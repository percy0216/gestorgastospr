/**
 * Mis gastos: lee los avisos de pago de BBVA y BCP en tu Gmail y los deja "por confirmar" en la app.
 * Corre dentro de tu cuenta de Google. Solo puede leer el correo: no lo envía, borra ni modifica.
 * Instalación: ver correo/LEEME.md.
 */
var PROYECTO = 'mis-gastos-percy';
var DIAS = 7;
// Si entras a la app con otra cuenta de Google, escribe aquí ese correo.
var CORREO_APP = '';

/** Ejecuta esta función una sola vez: deja la revisión automática cada 10 minutos. */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'revisar') ScriptApp.deleteTrigger(t);
  });
  revisar();
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(10).create();
  console.log('Listo: revisaré tu correo cada 10 minutos.');
}

function revisar() {
  var memoria = PropertiesService.getUserProperties();
  var vistos = JSON.parse(memoria.getProperty('vistos') || '[]');
  var correo = (CORREO_APP || Session.getEffectiveUser().getEmail()).toLowerCase();
  var consulta = 'newer_than:' + DIAS + 'd {from:bbva from:bcp from:viabcp from:notificacionesbcp}';
  var lista = (Gmail.Users.Messages.list('me', { q: consulta, maxResults: 100 }).messages || []);
  var nuevos = 0;

  lista.forEach(function (m) {
    if (vistos.indexOf(m.id) >= 0) return;
    var mensaje = Gmail.Users.Messages.get('me', m.id, { format: 'full' });
    var pago = leerPago(aTexto(cuerpo(mensaje.payload)), fechaDeLima(Number(mensaje.internalDate)));
    if (pago) {
      guardar(correo, m.id, pago); // si falla, lanza un error y se reintenta en la próxima vuelta
      nuevos++;
    }
    vistos.unshift(m.id);
    memoria.setProperty('vistos', JSON.stringify(vistos.slice(0, 300)));
  });
  console.log(lista.length + ' correos de BBVA y BCP en ' + DIAS + ' días, ' + nuevos + ' pagos nuevos.');
}

function fechaDeLima(ms) {
  return Utilities.formatDate(new Date(ms), 'America/Lima', "yyyy-MM-dd'T'HH:mm");
}

/** Contenido del mensaje: el HTML si lo hay, o el texto simple. */
function cuerpo(parte) {
  var hallado = { html: '', texto: '' };
  (function recorrer(p) {
    // El servicio de Gmail entrega el contenido ya decodificado, como lista de bytes.
    if (p.body && p.body.data) {
      var t = Utilities.newBlob(p.body.data).getDataAsString('UTF-8');
      if (p.mimeType === 'text/html') hallado.html += t;
      else if (p.mimeType === 'text/plain') hallado.texto += t;
    }
    (p.parts || []).forEach(recorrer);
  })(parte);
  return hallado.html || hallado.texto;
}

function guardar(correo, idMensaje, pago) {
  var id = pago.operacion ? pago.origen.toLowerCase() + '_' + pago.operacion : 'correo_' + idMensaje;
  var url = 'https://firestore.googleapis.com/v1/projects/' + PROYECTO + '/databases/(default)/documents/correos/' +
    encodeURIComponent(correo) + '/pagos/' + encodeURIComponent(id);
  var r = UrlFetchApp.fetch(url, {
    method: 'patch',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROYECTO },
    payload: JSON.stringify({ fields: {
      fecha: { stringValue: pago.fecha },
      monto: { integerValue: String(pago.monto) },
      destinatario: { stringValue: pago.destinatario },
      operacion: { stringValue: pago.operacion },
      origen: { stringValue: pago.origen },
      nota: { stringValue: pago.nota }
    } }),
    muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('Firestore respondió ' + r.getResponseCode() + ': ' + r.getContentText());
}

// ---- Lectura del texto: funciones puras, probadas en src/lib/correo.test.ts ----

function aTexto(html) {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/&([aeioun])(acute|tilde);/gi, function (_, l, t) { return (l + (t.toLowerCase() === 'acute' ? '\u0301' : '\u0303')).normalize('NFC'); })
    .replace(/&amp;/gi, '&')
    .replace(/[\u200b-\u200f\u034f\ufeff\u00ad]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Devuelve el pago descrito en el correo, o null si el correo no es de un pago hecho. */
function leerPago(texto, fechaCorreo) {
  var MONTO = '(S\\/|US\\$|\\$)\\s*([\\d,]+(?:\\.\\d{2})?)';
  var bcp = new RegExp('Realizaste un consumo de ' + MONTO + ' con tu .{0,60}? en (.+?)\\.? Por tu seguridad', 'i').exec(texto);
  var plin = new RegExp('Plineaste ' + MONTO + ' a (.+?) Detalles de tu plineo', 'i').exec(texto);
  var bbva = new RegExp('Has realizado con [eé]xito la operaci[oó]n:? (.{1,60}?) Importe \\w+:? ' + MONTO, 'i').exec(texto);

  var p = bcp ? { origen: 'BCP', moneda: bcp[1], monto: bcp[2], destinatario: bcp[3] }
    : plin ? { origen: 'BBVA', moneda: plin[1], monto: plin[2], destinatario: plin[3] }
    : bbva ? { origen: 'BBVA', moneda: bbva[2], monto: bbva[3], destinatario: comercio(texto) }
    : null;
  if (!p) return null;

  var enSoles = p.moneda.toUpperCase() === 'S/';
  var op = /(?:n[uú]mero|c[oó]digo|nro\.?) de operaci[oó]n:?\s*([A-Z\d]{4,40})\b/i.exec(texto);
  return {
    origen: p.origen,
    // En otra moneda queda en 0 y la app pide el monto en soles.
    monto: enSoles ? Math.round(Number(p.monto.replace(/,/g, '')) * 100) : 0,
    nota: enSoles ? '' : 'Pagaste ' + p.moneda + ' ' + p.monto,
    destinatario: p.destinatario.trim().slice(0, 200),
    operacion: op && /\d/.test(op[1]) ? op[1].toUpperCase() : '',
    fecha: leerFechaCorreo(texto) || fechaCorreo
  };
}

function comercio(texto) {
  var m = /(?:nombre del )?(?:comercio|servicio|contacto|beneficiario|destinatario):? (.+?) (?=n[uú]mero|c[oó]digo|fecha|importe|comisi[oó]n|cuenta|tarjeta|referencia|entidad|celular|destino|itf|tipo|forma|medio)/i.exec(texto);
  return m && m[1].length <= 80 ? m[1] : '';
}

function leerFechaCorreo(texto) {
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'se', 'oct', 'nov', 'dic'];
  var f = /(\d{1,2}) (?:de )?([a-z]{3,10})\.?,? (?:de |del )?(\d{4}),?(?: -)? (\d{1,2}):(\d{2})(?: ?([ap])\.? ?m)?/i.exec(texto);
  if (!f) return null;
  var mes = 1 + MESES.map(function (m) { return f[2].toLowerCase().indexOf(m) === 0; }).indexOf(true);
  if (!mes) return null;
  var hora = Number(f[4]);
  if (f[6]) hora = (hora % 12) + (f[6].toLowerCase() === 'p' ? 12 : 0);
  var dos = function (n) { return ('0' + n).slice(-2); };
  return f[3] + '-' + dos(mes) + '-' + dos(f[1]) + 'T' + dos(hora) + ':' + f[5];
}

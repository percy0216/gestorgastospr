/**
 * Mis gastos: lee los avisos de pago de BBVA y BCP en tu Gmail y los deja "por confirmar" en la app.
 * También envía los recordatorios al teléfono.
 * Corre dentro de tu cuenta de Google. Solo puede leer el correo: no lo envía, borra ni modifica.
 * Instalación: ver correo/LEEME.md.
 */
var PROYECTO = 'mis-gastos-percy';
var DIAS = 7;
// Si entras a la app con otra cuenta de Google, escribe aquí ese correo.
var CORREO_APP = '';

/** Ejecuta esta función al instalar o al cambiar el código. Activa los recordatorios en la app antes de ejecutarla. */
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  revisar();
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(10).create();
  console.log('Listo: revisaré tu correo cada 10 minutos y te recordaré a la hora que elijas en la app.');
  var enviados = avisar('Recordatorios listos', 'Así te avisaré cuando haya gastos por registrar.');
  console.log(enviados ? 'Envié un aviso de prueba a ' + enviados + ' teléfono(s).'
    : 'Ningún teléfono recibió el aviso de prueba. Activa "Recordatorios" en la app y ejecuta instalar otra vez.');
}

function revisar() {
  try {
    leerCorreos();
  } finally {
    recordar(); // aunque falle Gmail
  }
}

function leerCorreos() {
  var memoria = PropertiesService.getUserProperties();
  var vistos = JSON.parse(memoria.getProperty('vistos') || '[]');
  var consulta = 'newer_than:' + DIAS + 'd {from:bbva from:bcp from:viabcp from:notificacionesbcp}';
  var lista = (Gmail.Users.Messages.list('me', { q: consulta, maxResults: 100 }).messages || []);
  var nuevos = 0;

  try {
    lista.forEach(function (m) {
      if (vistos.indexOf(m.id) >= 0) return;
      var mensaje = Gmail.Users.Messages.get('me', m.id, { format: 'full' });
      var pago = leerPago(aTexto(cuerpo(mensaje.payload)), fechaDeLima(Number(mensaje.internalDate)));
      if (pago) {
        guardar(m.id, pago); // si falla, lanza un error y se reintenta en la próxima vuelta
        nuevos++;
      }
      vistos.unshift(m.id);
      memoria.setProperty('vistos', JSON.stringify(vistos.slice(0, 300)));
    });
  } finally {
    console.log(lista.length + ' correos de BBVA y BCP en ' + DIAS + ' días, ' + nuevos + ' pagos nuevos.');
    if (nuevos) avisar(nuevos === 1 ? 'Tienes un pago nuevo' : 'Tienes ' + nuevos + ' pagos nuevos', 'Toca para ponerle categoría.');
  }
}

/** Una vez al día, a cada teléfono en la hora que eligió en la app. */
function recordar() {
  var memoria = PropertiesService.getUserProperties();
  var ahora = fechaDeLima(Date.now());
  var hoy = ahora.slice(0, 10);
  var enviados = JSON.parse(memoria.getProperty('recordados') || '{}');
  try {
    var toca = telefonos().filter(function (t) { return t.hora === Number(ahora.slice(11, 13)) && enviados[t.id] !== hoy; });
    if (!toca.length) return;
    var aviso = textoRecordatorio((firestore('get', '/pagos?pageSize=300&mask.fieldPaths=fecha').documents || []).length);
    toca.forEach(function (t) {
      if (!enviarA(t, aviso.titulo, aviso.texto)) return;
      enviados[t.id] = hoy;
      memoria.setProperty('recordados', JSON.stringify(enviados));
    });
  } catch (e) {
    console.error(e);
  }
}

/** Avisa a todos los teléfonos con recordatorios activos. Devuelve a cuántos llegó. */
function avisar(titulo, texto) {
  try {
    return telefonos().filter(function (t) { return enviarA(t, titulo, texto); }).length;
  } catch (e) {
    console.error(e); // un aviso que falla no debe frenar el registro de pagos
    return 0;
  }
}

function telefonos() {
  return (firestore('get', '/telefonos').documents || []).map(function (d) {
    return { id: d.name.split('/').pop(), token: d.fields.token.stringValue, hora: d.fields.hora ? Number(d.fields.hora.integerValue) : 21 };
  });
}

function enviarA(telefono, titulo, texto) {
  var r = llamar('post', 'https://fcm.googleapis.com/v1/projects/' + PROYECTO + '/messages:send', {
    message: {
      token: telefono.token,
      data: { titulo: titulo, texto: texto },
      webpush: { headers: { Urgency: 'high', TTL: '43200' } }
    }
  });
  if (r.getResponseCode() === 200) return true;
  // El teléfono desinstaló la app o apagó los avisos.
  if (/UNREGISTERED/.test(r.getContentText())) firestore('delete', '/telefonos/' + telefono.id);
  else console.error('El aviso no salió: ' + r.getContentText());
  return false;
}

function firestore(metodo, ruta, datos) {
  var correo = (CORREO_APP || Session.getEffectiveUser().getEmail()).toLowerCase();
  var r = llamar(metodo, 'https://firestore.googleapis.com/v1/projects/' + PROYECTO + '/databases/(default)/documents/correos/' +
    encodeURIComponent(correo) + ruta, datos);
  if (r.getResponseCode() !== 200) throw new Error('Firestore respondió ' + r.getResponseCode() + ': ' + r.getContentText());
  return JSON.parse(r.getContentText());
}

function llamar(metodo, url, datos) {
  var opciones = {
    method: metodo,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROYECTO },
    muteHttpExceptions: true
  };
  if (datos) {
    opciones.contentType = 'application/json';
    opciones.payload = JSON.stringify(datos);
  }
  return UrlFetchApp.fetch(url, opciones);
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

function guardar(idMensaje, pago) {
  var id = pago.operacion ? pago.origen.toLowerCase() + '_' + pago.operacion : 'correo_' + idMensaje;
  firestore('patch', '/pagos/' + encodeURIComponent(id), { fields: {
    fecha: { stringValue: pago.fecha },
    monto: { integerValue: String(pago.monto) },
    destinatario: { stringValue: pago.destinatario },
    operacion: { stringValue: pago.operacion },
    origen: { stringValue: pago.origen },
    nota: { stringValue: pago.nota }
  } });
}

// ---- Funciones puras, probadas en src/lib/correo.test.ts ----

function textoRecordatorio(porConfirmar) {
  if (!porConfirmar) return { titulo: '¿Pagaste algo hoy?', texto: 'Anota lo de Yape, Interbank y efectivo. Es un minuto.' };
  return {
    titulo: porConfirmar === 1 ? 'Te queda 1 gasto por confirmar' : 'Te quedan ' + porConfirmar + ' gastos por confirmar',
    texto: 'Ponles categoría y anota lo de Yape, Interbank y efectivo.'
  };
}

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

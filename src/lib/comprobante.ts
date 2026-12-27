import type { Comprobante } from './gastos'

export interface Linea {
  texto: string
  arriba: number
  abajo: number
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'se[pt]', 'oct', 'nov', 'dic']
const FECHA = new RegExp(`(\\d{1,2})\\s+(?:de\\s+)?(${MESES.join('|')})[a-z]*\\.?\\s+(?:de\\s+)?(\\d{4})(.*)`, 'i')
const dos = (n: number) => String(n).padStart(2, '0')

/** Lee "10 nov. 2026 | 10:30 p. m." o "27 noviembre 2026, 08:47 h". Exige día y hora. */
export function leerFecha(texto: string): string | null {
  const f = FECHA.exec(texto)
  const h = f && /(\d{1,2}):(\d{2})\s*([ap])?/i.exec(f[4]!)
  if (!f || !h) return null
  const dia = Number(f[1])
  const mes = MESES.findIndex((m) => new RegExp(`^${m}`, 'i').test(f[2]!)) + 1
  let hora = Number(h[1])
  if (h[3]) hora = (hora % 12) + (h[3].toLowerCase() === 'p' ? 12 : 0)
  if (dia < 1 || dia > 31 || hora > 23 || Number(h[2]) > 59) return null
  return `${f[3]}-${dos(mes)}-${dos(dia)}T${dos(hora)}:${h[2]}`
}

const limpiarNombre = (s: string) => s.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')

const ETIQUETA_NOMBRE = /^(?:nombre del (?:contacto|servicio)|enviado a|comercio|contacto|beneficiario|destinatario)\b:?\s*(.*)/i

function leerDestinatario(textos: string[], iYape: number, iFecha: number) {
  // Yape recorta el apellido ("Mac*"): el asterisco se quita para que el nombre salga siempre igual.
  if (iYape >= 0) return iFecha - 1 > iYape ? limpiarNombre(textos[iFecha - 1]!) : ''
  const i = textos.findIndex((t) => ETIQUETA_NOMBRE.test(t))
  if (i < 0) return ''
  const valor = ETIQUETA_NOMBRE.exec(textos[i]!)![1]!
  const siguiente = textos[i + 1] ?? ''
  // BBVA: el nombre va al lado y, si es largo, sigue abajo en minúscula.
  if (valor) return limpiarNombre(valor + (/^\p{Ll}/u.test(siguiente) ? ` ${siguiente}` : ''))
  // Interbank: el nombre va debajo, en una o dos líneas, hasta el celular o la siguiente etiqueta.
  const lineas = textos.slice(i + 1, i + 3)
  const fin = lineas.findIndex((t) => /:$|\d{3}/.test(t))
  return limpiarNombre(lineas.slice(0, fin < 0 ? 2 : fin).join(' '))
}

export interface Zona {
  arriba: number
  abajo: number
}

export interface Lectura extends Comprobante {
  /** Franja donde está el monto, para leerlo aparte. En bancos desconocidos no se sabe. */
  zonaMonto: Zona | null
  /** Franja del número de operación, solo si a la primera no salió limpio. */
  zonaOperacion: Zona | null
}

const PAGO = /(?:operaci[oó]n|transferencia|pago|env[ií]o)\s+(?:exitos|realizad)|(?:n[uú]mero|nro\.?|c[oó]digo) de operaci[oó]n|^constancia/i
const RECIBIDO = /te (?:yape|plin)|recibiste/i

function reconocer(textos: string[]) {
  const buscar = (r: RegExp) => textos.findIndex((t) => r.test(t))
  const hay = (r: RegExp) => buscar(r) >= 0

  const iYape = buscar(/yapeaste/i)
  if (iYape >= 0) return { origen: 'Yape' as const, iYape, iMonto: iYape }
  if (hay(RECIBIDO)) return null

  const iExito = buscar(/pago exitoso|pagaste a trav|transferencia exitosa/i)
  // La constancia que se comparte puede venir sin el título "Constancia", pero sí con sus etiquetas.
  if (iExito >= 0 && hay(/^c[oó]digo de operaci[oó]n:?$/i)) return { origen: 'Interbank' as const, iYape, iMonto: iExito }

  const iImporte = buscar(/^importe (?:enviado|pagado|transferido|total)/i)
  if (iImporte >= 0 && hay(/bbva|env[ií]o a contactos|plin enviado/i)) return { origen: 'BBVA' as const, iYape, iMonto: iImporte }

  if (hay(PAGO)) return { origen: 'Otro' as const, iYape, iMonto: -1 }
  return null
}

/** En un banco desconocido solo vale un monto escrito completo, con "S/" y céntimos. */
function montoEscrito(textos: string[]) {
  for (const t of textos) {
    const m = /s\/\.?\s*(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?!\d)/i.exec(t)
    if (!m || /comisi[oó]n|saldo|itf/i.test(t)) continue
    const centimos = Math.round(Number(m[1]!.replace(/,/g, '')) * 100)
    if (centimos > 0) return centimos
  }
  return null
}

function leerOperacion(lineas: Linea[], textos: string[]) {
  const etiqueta = /(?:nro\.?|n[uú]mero|c[oó]digo) de operaci[oó]n:?\s*(.*)$/i
  const i = textos.findIndex((t) => etiqueta.test(t))
  if (i < 0) return { operacion: '', zonaOperacion: null }
  const alLado = etiqueta.exec(textos[i]!)![1]!
  const texto = alLado || (textos[i + 1] ?? '')
  // Las operaciones no usan la letra O: si aparece, es un cero mal leído.
  if (/^[a-z\d]{5,}$/i.test(texto) && (alLado || /^\d+$/.test(texto)))
    return { operacion: texto.toUpperCase().replace(/O/g, '0'), zonaOperacion: null }
  const abajo = lineas[i + 1]
  const zona = !alLado && abajo ? { arriba: lineas[i]!.abajo + 2, abajo: abajo.abajo + 6 } : null
  return { operacion: '', zonaOperacion: zona }
}

/** Interpreta las líneas leídas de una captura. Devuelve null si no parece un pago hecho. */
export function interpretar(lineas: Linea[]): Lectura | null {
  const textos = lineas.map((l) => l.texto.trim())
  const banco = reconocer(textos)
  if (!banco) return null
  const { origen, iYape, iMonto } = banco

  const iFecha = textos.findIndex((t) => !/vencimiento/i.test(t) && leerFecha(t))
  const fecha = iFecha >= 0 ? leerFecha(textos[iFecha]!) : null
  const monto = origen === 'Otro' ? montoEscrito(textos) : null
  // Hablar de pagos no basta: sin fecha ni monto no es un comprobante.
  if (origen === 'Otro' && !fecha && !monto) return null

  const desde = lineas[iMonto]
  const hasta =
    origen === 'Yape'
      ? iFecha - 1 > iYape ? lineas[iFecha - 1] : undefined
      : lineas.slice(iMonto + 1).find((_, i) =>
          /^(?:entidad|informaci[oó]n|comisi[oó]n|n[uú]mero|fecha|nombre|enviado a|medio de pago|comercio)/i.test(textos[iMonto + 1 + i]!),
        )

  return {
    origen,
    fecha,
    monto,
    destinatario: leerDestinatario(textos, iYape, iFecha),
    zonaMonto: desde && hasta && hasta.arriba > desde.abajo ? { arriba: desde.abajo + 1, abajo: hasta.arriba } : null,
    ...leerOperacion(lineas, textos),
  }
}

/** Convierte "372.64" o "1,250" a céntimos, solo si el formato y la forma de la imagen coinciden. */
export function validarMonto(texto: string, digitos: number, separadores: number): number | null {
  const t = texto.replace(/\s/g, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{2})?$/.test(t)) return null
  if (t.replace(/\D/g, '').length !== digitos || t.replace(/\d/g, '').length !== separadores) return null
  const centimos = Math.round(Number(t.replace(/,/g, '')) * 100)
  return centimos > 0 ? centimos : null
}

export interface Trazo {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** Quita el "S/", que siempre son los dos primeros trazos, y separa dígitos de puntos y comas. */
export function separarMonto(trazos: Trazo[]) {
  const nada = { utiles: [] as Trazo[], digitos: 0, separadores: 0 }
  const alto = (t: Trazo) => t.y1 - t.y0
  const maximo = Math.max(0, ...trazos.map(alto))
  const altos = trazos.filter((t) => alto(t) > maximo * 0.7).map((t) => t.y1).sort((a, b) => a - b)
  const base = altos[Math.floor(altos.length / 2)] ?? 0
  const enBase = (t: Trazo) => t.y1 > base - maximo * 0.08
  const [s, barra, ...resto] = trazos
  // "S/" flota sobre la línea base (Yape, Plin) o se apoya en ella (BBVA). Si no es claro, mejor no leer:
  // quitar un dígito por error daría un monto falso.
  if (!s || !barra || enBase(s) !== enBase(barra) || s.x1 - s.x0 > maximo * 0.9) return nada
  const utiles = resto.filter(enBase)
  const separadores = utiles.filter((t) => alto(t) < maximo * 0.4).length
  return { utiles, digitos: utiles.length - separadores, separadores }
}

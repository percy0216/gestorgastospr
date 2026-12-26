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

/** Yape recorta el apellido ("Mac*"): el asterisco se quita para que el nombre salga siempre igual. */
function leerDestinatario(lineas: string[], esYape: boolean, iFecha: number) {
  if (esYape) {
    const inicio = lineas.findIndex((l) => /yapeaste/i.test(l))
    return iFecha - 1 > inicio ? limpiarNombre(lineas[iFecha - 1]!) : ''
  }
  const etiqueta = /^(?:contacto|nombre del servicio|beneficiario|destinatario)\s+(.+)/i
  const i = lineas.findIndex((l) => etiqueta.test(l))
  if (i < 0) return ''
  const siguiente = lineas[i + 1] ?? ''
  // Un nombre largo continúa en la línea siguiente, en minúscula; una etiqueta empieza en mayúscula.
  const nombre = etiqueta.exec(lineas[i]!)![1]! + (/^\p{Ll}/u.test(siguiente) ? ` ${siguiente}` : '')
  return limpiarNombre(nombre)
}

export interface Lectura extends Omit<Comprobante, 'monto'> {
  /** Franja vertical de la imagen donde está el monto. */
  zonaMonto: { arriba: number; abajo: number } | null
}

/** Interpreta las líneas leídas de una captura. Devuelve null si no parece un pago de Yape o BBVA. */
export function interpretar(lineas: Linea[]): Lectura | null {
  const textos = lineas.map((l) => l.texto.trim())
  const iYape = textos.findIndex((t) => /yapeaste/i.test(t))
  const iImporte = textos.findIndex((t) => /^importe (?:enviado|pagado|transferido)/i.test(t))
  const esYape = iYape >= 0
  if (!esYape && iImporte < 0) return null

  const iFecha = textos.findIndex((t) => !/vencimiento/i.test(t) && leerFecha(t))
  const operacion = textos
    .map((t) => /(?:nro\.?|n[uú]mero) de operaci[oó]n\s+([a-z\d]{5,})$/i.exec(t)?.[1])
    .find(Boolean)

  const desde = lineas[esYape ? iYape : iImporte]!
  const hasta = esYape
    ? iFecha - 1 > iYape ? lineas[iFecha - 1] : undefined
    : lineas.slice(iImporte + 1).find((l) => /^(?:entidad|informaci[oó]n|comisi[oó]n|n[uú]mero)/i.test(l.texto.trim()))

  return {
    origen: esYape ? 'Yape' : 'BBVA',
    fecha: iFecha >= 0 ? leerFecha(textos[iFecha]!) : null,
    destinatario: leerDestinatario(textos, esYape, iFecha),
    // Las operaciones no usan la letra O: si aparece, es un cero mal leído.
    operacion: (operacion ?? '').toUpperCase().replace(/O/g, '0'),
    zonaMonto: hasta && hasta.arriba > desde.abajo ? { arriba: desde.abajo, abajo: hasta.arriba } : null,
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

/** Quita el "S/" de los trazos del monto y separa dígitos de puntos y comas. */
export function separarMonto(trazos: Trazo[]) {
  const alto = (t: Trazo) => t.y1 - t.y0
  const maximo = Math.max(0, ...trazos.map(alto))
  const base = Math.max(0, ...trazos.filter((t) => alto(t) > maximo * 0.7).map((t) => t.y1))
  // En Yape "S/" flota sobre la línea base; en BBVA está a la misma altura y son los dos primeros trazos.
  const enBase = trazos.filter((t) => t.y1 > base - maximo * 0.15)
  const utiles = enBase.length < trazos.length ? enBase : trazos.slice(2)
  const separadores = utiles.filter((t) => alto(t) < maximo * 0.4).length
  return { utiles, digitos: utiles.length - separadores, separadores }
}

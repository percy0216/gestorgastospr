import nucleo from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import obrero from 'tesseract.js/dist/worker.min.js?url'
import type { Worker } from 'tesseract.js'
import { type Linea, type Trazo, interpretar, separarMonto, validarMonto } from './comprobante'
import type { Comprobante } from './gastos'

// Todo el OCR se sirve desde la propia app: la imagen nunca sale del teléfono.
let motor: Promise<{ texto: Worker; monto: Worker }> | null = null

async function crearMotor() {
  const { createWorker, PSM } = await import('tesseract.js')
  const crear = () =>
    createWorker('spa', 1, {
      langPath: new URL('/ocr', location.href).href, // public/ocr/spa.traineddata.gz
      workerPath: new URL(obrero, location.href).href,
      corePath: new URL(nucleo, location.href).href,
      cacheMethod: 'none',
    })
  const [texto, monto] = await Promise.all([crear(), crear()])
  await monto.setParameters({ tessedit_char_whitelist: '0123456789.,', tessedit_pageseg_mode: PSM.SINGLE_LINE })
  return { texto, monto }
}

export function prepararLector() {
  motor ??= crearMotor().catch((e: unknown) => {
    motor = null
    throw e
  })
  return motor
}

function lienzo(ancho: number, alto: number) {
  const c = document.createElement('canvas')
  c.width = ancho
  c.height = alto
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ancho, alto)
  return { c, ctx }
}

/** Columnas seguidas con tinta oscura. El confeti de Yape es claro, así que no cuenta. */
function buscarTrazos({ data, width, height }: ImageData): Trazo[] {
  const trazos: Trazo[] = []
  let actual: Trazo | null = null
  for (let x = 0; x < width; x++) {
    let y0 = -1
    let y1 = -1
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4
      if (data[i]! * 0.299 + data[i + 1]! * 0.587 + data[i + 2]! * 0.114 < 128) {
        if (y0 < 0) y0 = y
        y1 = y
      }
    }
    if (y0 < 0) actual = null
    else if (actual) {
      actual.x1 = x
      actual.y0 = Math.min(actual.y0, y0)
      actual.y1 = Math.max(actual.y1, y1)
    } else trazos.push((actual = { x0: x, x1: x, y0, y1 }))
  }
  // Lo que llena toda la altura es el fondo morado de los costados, no texto.
  return trazos.filter((t) => t.y1 - t.y0 > 3 && t.x1 - t.x0 > 1 && t.y1 - t.y0 < height - 1)
}

async function leerMontoDeZona(foto: ReturnType<typeof lienzo>, zona: { arriba: number; abajo: number }, lector: Worker) {
  const recorte = foto.ctx.getImageData(0, zona.arriba, foto.c.width, zona.abajo - zona.arriba)
  const { utiles, digitos, separadores } = separarMonto(buscarTrazos(recorte))
  if (!digitos) return null

  const x0 = Math.min(...utiles.map((t) => t.x0)) - 1
  const x1 = Math.max(...utiles.map((t) => t.x1)) + 2
  const y0 = Math.min(...utiles.map((t) => t.y0)) - 1
  const y1 = Math.max(...utiles.map((t) => t.y1)) + 2
  // Tesseract falla con letras enormes: se lleva a unos 40 px de alto con margen blanco.
  const escala = 40 / (y1 - y0)
  const { c, ctx } = lienzo(Math.ceil((x1 - x0) * escala) + 40, 80)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(foto.c, x0, zona.arriba + y0, x1 - x0, y1 - y0, 20, 20, (x1 - x0) * escala, 40)
  const { data } = await lector.recognize(c)
  return validarMonto(data.text, digitos, separadores)
}

/** Lee una captura de Yape o BBVA. Devuelve null si no reconoce un comprobante. */
export async function leerComprobante(archivo: Blob): Promise<Comprobante | null> {
  const [imagen, lectores] = await Promise.all([createImageBitmap(archivo), prepararLector()])
  const escala = Math.min(1, 1440 / imagen.width)
  const foto = lienzo(Math.round(imagen.width * escala), Math.round(imagen.height * escala))
  foto.ctx.drawImage(imagen, 0, 0, foto.c.width, foto.c.height)
  imagen.close()

  const { data } = await lectores.texto.recognize(foto.c, {}, { text: true, blocks: true })
  const lineas: Linea[] = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .map((l) => ({ texto: l.text, arriba: l.bbox.y0, abajo: l.bbox.y1 }))
    .sort((a, b) => a.arriba - b.arriba)
  const lectura = interpretar(lineas)
  if (!lectura) return null

  const { zonaMonto, ...datos } = lectura
  return { ...datos, monto: zonaMonto && (await leerMontoDeZona(foto, zonaMonto, lectores.monto)) }
}

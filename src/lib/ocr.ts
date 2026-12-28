import nucleo from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import obrero from 'tesseract.js/dist/worker.min.js?url'
import type { Worker } from 'tesseract.js'
import { type Linea, type Trazo, type Zona, interpretar, separarMonto, validarMonto } from './comprobante'
import type { Comprobante } from './gastos'
import { esApp } from './nativo'

// Todo el OCR se sirve desde la propia app: la imagen nunca sale del teléfono.
let motor: Promise<{ texto: Worker; monto: Worker }> | null = null

async function crearMotor() {
  const { createWorker, PSM } = await import('tesseract.js')
  const crear = () =>
    createWorker('spa', 1, {
      langPath: new URL('/ocr', location.href).href, // public/ocr/spa.traineddata.gz
      gzip: !esApp, // Android guarda sus archivos ya descomprimidos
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

/**
 * Pasa la zona a tinta negra sobre blanco según el contraste con el fondo, así da igual que el texto
 * sea negro, verde o blanco en modo oscuro. El confeti de Yape contrasta poco y no llega a tinta.
 */
function normalizar(imagen: ImageData) {
  const { data, width, height } = imagen
  const luz = new Uint8Array(width * height)
  const veces = new Uint32Array(256)
  for (let i = 0; i < luz.length; i++) {
    luz[i] = data[i * 4]! * 0.299 + data[i * 4 + 1]! * 0.587 + data[i * 4 + 2]! * 0.114
    veces[luz[i]!]!++
  }
  const fondo = veces.indexOf(Math.max(...veces))
  const contraste = luz.map((l) => Math.abs(l - fondo))
  for (let i = 0; i < luz.length; i++) data.fill(255 - Math.min(255, contraste[i]! * 1.9), i * 4, i * 4 + 3)
  return contraste
}

/** Columnas seguidas con tinta. */
function buscarTrazos(contraste: Uint8Array, width: number, height: number): Trazo[] {
  const trazos: Trazo[] = []
  let actual: Trazo | null = null
  for (let x = 0; x < width; x++) {
    let y0 = -1
    let y1 = -1
    for (let y = 0; y < height; y++) {
      if (contraste[y * width + x]! > 118) {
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

type Foto = ReturnType<typeof lienzo>

function recortar(foto: Foto, zona: Zona) {
  const imagen = foto.ctx.getImageData(0, zona.arriba, foto.c.width, zona.abajo - zona.arriba)
  const trazos = buscarTrazos(normalizar(imagen), imagen.width, imagen.height)
  return { imagen, trazos }
}

async function leerTrazos(imagen: ImageData, trazos: Trazo[], lector: Worker) {
  const x0 = Math.min(...trazos.map((t) => t.x0)) - 1
  const x1 = Math.max(...trazos.map((t) => t.x1)) + 2
  const y0 = Math.min(...trazos.map((t) => t.y0)) - 1
  const y1 = Math.max(...trazos.map((t) => t.y1)) + 2
  const limpia = lienzo(imagen.width, imagen.height)
  limpia.ctx.putImageData(imagen, 0, 0)
  // Tesseract falla con letras enormes: se lleva a unos 40 px de alto con margen blanco.
  const escala = 40 / (y1 - y0)
  const { c, ctx } = lienzo(Math.ceil((x1 - x0) * escala) + 40, 80)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(limpia.c, x0, y0, x1 - x0, y1 - y0, 20, 20, (x1 - x0) * escala, 40)
  return (await lector.recognize(c)).data.text.replace(/\s/g, '')
}

async function leerMonto(foto: Foto, zona: Zona, lector: Worker) {
  const { imagen, trazos } = recortar(foto, zona)
  const { utiles, digitos, separadores } = separarMonto(trazos)
  return digitos ? validarMonto(await leerTrazos(imagen, utiles, lector), digitos, separadores) : null
}

async function leerOperacion(foto: Foto, zona: Zona, lector: Worker) {
  const { imagen, trazos } = recortar(foto, zona)
  if (trazos.length < 5) return ''
  const texto = await leerTrazos(imagen, trazos, lector)
  return /^\d+$/.test(texto) && texto.length === trazos.length ? texto : ''
}

/** Lee la captura de un pago. Devuelve null si no reconoce un comprobante. */
export async function leerComprobante(archivo: Blob): Promise<Comprobante | null> {
  const [imagen, lectores] = await Promise.all([createImageBitmap(archivo), prepararLector()])
  // Las imágenes reenviadas llegan reducidas: ampliarlas mejora mucho la lectura.
  const escala = Math.min(3, Math.max(1, 1080 / imagen.width), 1440 / imagen.width)
  const foto = lienzo(Math.round(imagen.width * escala), Math.round(imagen.height * escala))
  foto.ctx.imageSmoothingQuality = 'high'
  foto.ctx.drawImage(imagen, 0, 0, foto.c.width, foto.c.height)
  imagen.close()

  const { data } = await lectores.texto.recognize(foto.c, {}, { text: true, blocks: true })
  const lineas: Linea[] = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .map((l) => ({ texto: l.text, arriba: l.bbox.y0, abajo: l.bbox.y1 }))
    .sort((a, b) => a.arriba - b.arriba)
  const lectura = interpretar(lineas)
  if (!lectura) return null

  const { zonaMonto, zonaOperacion, ...datos } = lectura
  if (zonaMonto) datos.monto = await leerMonto(foto, zonaMonto, lectores.monto)
  if (zonaOperacion) datos.operacion = await leerOperacion(foto, zonaOperacion, lectores.monto)
  return datos
}

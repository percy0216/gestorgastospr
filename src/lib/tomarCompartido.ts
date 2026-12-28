import { CACHE_COMPARTIDO, CLAVE_COMPARTIDO } from './compartido'
import { esApp } from './nativo'

export async function tomarCompartido(): Promise<Blob | null> {
  if (esApp) {
    // Android entrega la imagen una sola vez.
    const r = await fetch('/nativo/compartido')
    return r.status === 200 ? r.blob() : null
  }
  if (!('caches' in globalThis)) return null
  const cache = await caches.open(CACHE_COMPARTIDO)
  const respuesta = await cache.match(CLAVE_COMPARTIDO)
  if (!respuesta) return null
  const imagen = await respuesta.blob()
  await cache.delete(CLAVE_COMPARTIDO)
  return imagen
}

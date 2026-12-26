// El service worker deja aquí la imagen compartida; la app la toma y la borra en el acto.
export const CACHE_COMPARTIDO = 'compartido'
export const CLAVE_COMPARTIDO = '/imagen-compartida'

export async function tomarCompartido(): Promise<Blob | null> {
  if (!('caches' in globalThis)) return null
  const cache = await caches.open(CACHE_COMPARTIDO)
  const respuesta = await cache.match(CLAVE_COMPARTIDO)
  if (!respuesta) return null
  const imagen = await respuesta.blob()
  await cache.delete(CLAVE_COMPARTIDO)
  return imagen
}

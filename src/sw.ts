import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CACHE_COMPARTIDO, CLAVE_COMPARTIDO } from './lib/compartido'

declare const self: ServiceWorkerGlobalScope

// Una versión nueva espera a que la app diga cuándo entrar (actualizar.ts), para no cortar un formulario.
self.addEventListener('message', (e) => {
  if (e.data === 'activar') void self.skipWaiting()
})
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/__\//] }))

async function recibir(peticion: Request) {
  const imagen = (await peticion.formData()).get('comprobante')
  const cache = await caches.open(CACHE_COMPARTIDO)
  await cache.delete(CLAVE_COMPARTIDO)
  if (imagen instanceof File) await cache.put(CLAVE_COMPARTIDO, new Response(imagen))
  return Response.redirect('/#/compartido', 303)
}

self.addEventListener('fetch', (e) => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === '/compartir') e.respondWith(recibir(e.request))
})

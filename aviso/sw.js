// Reemplaza al de la web anterior en los teléfonos que la instalaron: borra su copia, se da de baja
// (con eso dejan de llegar los recordatorios viejos) y muestra el aviso. No toca los datos de la cuenta.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const c of await caches.keys()) await caches.delete(c)
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      await self.registration.unregister()
      for (const v of ventanas) v.navigate('/').catch(() => {})
    })(),
  ),
)

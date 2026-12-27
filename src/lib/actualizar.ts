import { useSyncExternalStore } from 'react'

let espera: ServiceWorker | null = null
const oyentes = new Set<() => void>()

function aplicar(sw: ServiceWorker) {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  sw.postMessage('activar')
}

/** Instala las versiones nuevas: sola al abrir en Inicio; si ya estás usando la app, con un botón. */
export async function registrarServiceWorker() {
  const alAbrir = /^(#\/?)?$/.test(location.hash)
  const r = await navigator.serviceWorker.register('/sw.js')
  if (r.waiting && navigator.serviceWorker.controller && alAbrir) return aplicar(r.waiting)

  const avisar = () => {
    if (!r.waiting || !navigator.serviceWorker.controller) return
    espera = r.waiting
    oyentes.forEach((f) => f())
  }
  avisar()
  const vigilar = (sw: ServiceWorker | null) => sw?.addEventListener('statechange', avisar)
  vigilar(r.installing)
  r.addEventListener('updatefound', () => vigilar(r.installing))
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) r.update().catch(() => {}) // sin conexión se intentará la próxima vez
  })
}

/** Función que pasa a la versión nueva, o null si ya es la última. */
export function useActualizar() {
  const sw = useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => espera,
  )
  return sw && (() => aplicar(sw))
}

import { useSyncExternalStore } from 'react'

interface EventoInstalar extends Event {
  prompt: () => Promise<unknown>
}

let evento: EventoInstalar | null = null
const oyentes = new Set<() => void>()
const cambiar = (e: EventoInstalar | null) => {
  evento = e
  oyentes.forEach((f) => f())
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  cambiar(e as EventoInstalar)
})
window.addEventListener('appinstalled', () => cambiar(null))

/** Función para instalar la app, o null si el navegador no lo ofrece o ya está instalada. */
export function useInstalar() {
  const e = useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => evento,
  )
  return (
    e &&
    (() => {
      void e.prompt()
      cambiar(null)
    })
  )
}

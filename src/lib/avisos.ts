import { useEffect, useState } from 'react'
import { guardarTelefono, quitarTelefono } from './almacen'
import { obtenerToken, olvidarToken } from './firebase'
import { esApp, pedir } from './nativo'

// Los avisos los envía correo/Codigo.gs a los teléfonos anotados aquí. El service worker los muestra (sw.ts).
const CLAVE = 'avisos.v1'

interface Config {
  uid: string
  /** Identifica este teléfono, para no dejar repetidos cuando cambia el token. */
  id: string
  /** Hora del recordatorio diario, de 0 a 23. */
  hora?: number
}

const HORA_INICIAL = 21

function leerConfig(uid: string): Config | null {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Config | null
    return c?.uid === uid ? c : null
  } catch {
    return null
  }
}

export class SinPermiso extends Error {}

function useAvisosWeb(uid: string, correo: string) {
  const [config, setConfig] = useState(() => leerConfig(uid))
  // La primera vez puede tardar bastante en registrarse el teléfono.
  const [activando, setActivando] = useState(false)
  const disponible = 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
  // Si se quitó el permiso desde Android, el interruptor debe verse apagado.
  const activo = config !== null && disponible && Notification.permission === 'granted'

  // El token puede cambiar con el tiempo: se renueva al abrir la app.
  useEffect(() => {
    if (activo && config) obtenerToken().then((t) => guardarTelefono(correo, config.id, t, config.hora ?? HORA_INICIAL)).catch((e) => console.error(e))
  }, [activo, config, correo])

  function anotar(nueva: Config) {
    localStorage.setItem(CLAVE, JSON.stringify(nueva))
    setConfig(nueva)
  }

  async function quitar() {
    if (!config) return
    localStorage.removeItem(CLAVE)
    setConfig(null)
    // Anular el token basta para que no lleguen más avisos, aunque no se pueda borrar la anotación.
    await Promise.all([quitarTelefono(correo, config.id), olvidarToken()])
  }

  return {
    disponible,
    activo,
    activando,
    hora: config?.hora ?? HORA_INICIAL,
    cambiarHora: (hora: number) => config && anotar({ ...config, hora }),
    quitar,
    async alternar() {
      if (activo) return quitar()
      if ((await Notification.requestPermission()) !== 'granted') throw new SinPermiso()
      setActivando(true)
      try {
        await obtenerToken()
      } finally {
        setActivando(false)
      }
      anotar(config ?? { uid, id: crypto.randomUUID() })
    },
  }
}

/** En la app, Android programa el resumen del día y lo arma con los movimientos de la cuenta. */
function useAvisosApp(uid: string): ReturnType<typeof useAvisosWeb> {
  const [config, setConfig] = useState(() => leerConfig(uid))
  const hora = config?.hora ?? HORA_INICIAL

  /** hora null lo apaga. Devuelve false si Android no deja mostrar notificaciones. */
  const programar = (h: number | null) => pedir<boolean>('recordatorio', { hora: h })
  function anotar(nueva: Config) {
    localStorage.setItem(CLAVE, JSON.stringify(nueva))
    setConfig(nueva)
  }
  async function quitar() {
    localStorage.removeItem(CLAVE)
    setConfig(null)
    await programar(null)
  }

  return {
    disponible: true,
    activo: config !== null,
    activando: false,
    hora,
    cambiarHora(h) {
      if (!config) return
      anotar({ ...config, hora: h })
      void programar(h)
    },
    quitar,
    async alternar() {
      if (config) return quitar()
      if (!(await programar(hora))) throw new SinPermiso()
      anotar({ uid, id: 'android', hora })
    },
  }
}

export const useAvisos = esApp ? useAvisosApp : useAvisosWeb

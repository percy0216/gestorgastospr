import { useEffect, useState } from 'react'
import { esApp, pedir } from './nativo'

// La huella la comprueba el propio teléfono (WebAuthn). Protege la pantalla de este dispositivo;
// los datos en la nube los protegen la sesión y firestore.rules.
const CLAVE = 'bloqueo.v1'
const ESPERA_MS = 60_000

interface Config {
  uid: string
  credencial: string
}

const aTexto = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)))
const aBytes = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
const azar = () => crypto.getRandomValues(new Uint8Array(32))

function leerConfig(uid: string): Config | null {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Config | null
    return c?.uid === uid ? c : null
  } catch {
    return null
  }
}

async function registrar(uid: string, correo: string): Promise<Config> {
  if (esApp) {
    await pedir('huella')
    return { uid, credencial: 'android' }
  }
  const c = (await navigator.credentials.create({
    publicKey: {
      challenge: azar(),
      rp: { name: 'Mis gastos' },
      user: { id: azar(), name: correo || 'Mis gastos', displayName: correo || 'Mis gastos' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!c) throw new Error('No se creó la credencial')
  return { uid, credencial: aTexto(c.rawId) }
}

async function verificar(config: Config) {
  if (esApp) return pedir('huella')
  const c = (await navigator.credentials.get({
    publicKey: {
      challenge: azar(),
      allowCredentials: [{ type: 'public-key', id: aBytes(config.credencial), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  // El bit 0x04 confirma que hubo huella, rostro o PIN, no solo un toque.
  const datos = c && new Uint8Array((c.response as AuthenticatorAssertionResponse).authenticatorData)
  if (!datos || !(datos[32]! & 0x04)) throw new Error('Sin verificación')
}

export function useBloqueo(uid: string, correo: string) {
  const [config, setConfig] = useState(() => leerConfig(uid))
  const [bloqueado, setBloqueado] = useState(config !== null)
  const [disponible, setDisponible] = useState(false)

  useEffect(() => {
    if (esApp) void pedir<boolean>('huellaDisponible').then(setDisponible, () => {})
    else if ('PublicKeyCredential' in window)
      void PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(setDisponible, () => {})
  }, [])

  // Vuelve a pedir la huella si la app estuvo más de un minuto en segundo plano.
  useEffect(() => {
    if (!config) return
    let oculta = 0
    const alCambiar = () => {
      if (document.hidden) oculta = Date.now()
      else if (oculta && Date.now() - oculta > ESPERA_MS) setBloqueado(true)
    }
    document.addEventListener('visibilitychange', alCambiar)
    return () => document.removeEventListener('visibilitychange', alCambiar)
  }, [config])

  const quitar = () => {
    localStorage.removeItem(CLAVE)
    setConfig(null)
    setBloqueado(false)
  }

  return {
    bloqueado,
    disponible,
    activo: config !== null,
    quitar,
    async abrir() {
      if (config) await verificar(config)
      setBloqueado(false)
    },
    /** Activa o desactiva el bloqueo. Las dos cosas piden la huella. */
    async alternar() {
      if (config) {
        await verificar(config)
        quitar()
      } else {
        const nueva = await registrar(uid, correo)
        localStorage.setItem(CLAVE, JSON.stringify(nueva))
        setConfig(nueva)
      }
    },
  }
}

import { useEffect, useState } from 'react'

// Puente con la app de Android (android/.../MainActivity.kt). En el navegador no existe.
interface Puente {
  postMessage: (texto: string) => void
  onmessage: ((e: MessageEvent<string>) => void) | null
}
interface Mensaje {
  id?: number
  valor?: unknown
  error?: string
  evento?: string
  hash?: string
}

const puente = (globalThis as { MisGastos?: Puente }).MisGastos
/** true dentro de la app de Android. */
export const esApp = puente !== undefined

const esperas = new Map<number, { listo: (v: unknown) => void; falla: (e: unknown) => void }>()
const oyentes = new Set<() => void>()
let ultimo = 0

if (puente)
  puente.onmessage = (e) => {
    const m = JSON.parse(e.data) as Mensaje
    if (m.evento === 'abrir' && m.hash) location.hash = m.hash
    if (m.evento === 'cambio') oyentes.forEach((f) => f())
    const espera = m.id === undefined ? undefined : esperas.get(m.id)
    if (!espera) return
    esperas.delete(m.id!)
    if (m.error === undefined) espera.listo(m.valor)
    else espera.falla(Object.assign(new Error(m.error), { code: m.error }))
  }

export function pedir<T = void>(metodo: string, datos: Record<string, unknown> = {}): Promise<T> {
  return new Promise<T>((listo, falla) => {
    if (!puente) return falla(new Error('Solo en la app de Android'))
    esperas.set(++ultimo, { listo: listo as (v: unknown) => void, falla })
    puente.postMessage(JSON.stringify({ ...datos, id: ultimo, metodo }))
  })
}

export interface AvisoDetectado {
  id: string
  origen: string
  fecha: string
  tipo: 'PAGO' | 'RECIBIDO' | 'DESCONOCIDO'
  monto: number
  persona: string
  texto: string
  enviado: boolean
}

export interface EstadoBancos {
  /** Permiso de Android para leer notificaciones. */
  permiso: boolean
  /** Sin restricción de batería. */
  libre: boolean
  conectada: boolean
  xiaomi: boolean
  /** Permiso para ver las capturas de Yape. */
  capturas: boolean
  registro: AvisoDetectado[]
}

/** Lectura de los avisos de los bancos. null en el navegador y hasta la primera respuesta. */
export function useBancos() {
  const [estado, setEstado] = useState<EstadoBancos | null>(null)
  useEffect(() => {
    if (!esApp) return
    const leer = () => void pedir<EstadoBancos>('estado').then(setEstado, (e) => console.error(e))
    leer()
    oyentes.add(leer)
    return () => void oyentes.delete(leer)
  }, [])
  return estado
}

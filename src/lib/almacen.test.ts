import { beforeEach, expect, test, vi } from 'vitest'
import type { Reto } from './reto'

type Oyente = (d: unknown) => void
const nube = vi.hoisted(() => ({ emitir: (() => {}) as (d: unknown) => void, fallar: (() => {}) as (e: unknown) => void, setDoc: vi.fn(async () => {}) }))
vi.mock('./firebase', () => ({ db: null }))
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), deleteDoc: vi.fn(), doc: vi.fn(() => 'doc'), setDoc: nube.setDoc,
  onSnapshot: (_: unknown, __: unknown, f: Oyente, e: Oyente) => {
    nube.emitir = f
    nube.fallar = e
    return () => {}
  },
}))
const { escucharReto } = await import('./almacen')

const reto = (marcadas: number[]): Reto => ({ inicial: 200, inicio: '2026-12-28', pareja: false, marcadas })
const foto = (datos: Reto | null, fromCache = false, hasPendingWrites = false) => ({ exists: () => datos !== null, data: () => datos, metadata: { fromCache, hasPendingWrites } })
const memoria = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => memoria.get(k) ?? null, removeItem: (k: string) => memoria.delete(k) })
let visto: Reto | null | undefined

beforeEach(() => {
  memoria.clear()
  nube.setDoc.mockClear()
  visto = undefined
  escucharReto('u', (r) => { visto = r })
})

test('sube el reto del teléfono una vez y borra la copia cuando el servidor lo confirma', () => {
  memoria.set('reto.v1.u', JSON.stringify(reto([1, 5])))
  nube.emitir(foto(null, true)) // sin conexión: se ve, pero no se sube
  expect(visto).toEqual(reto([1, 5]))
  expect(nube.setDoc).not.toHaveBeenCalled()
  nube.emitir(foto(null))
  nube.emitir(foto(null))
  expect(nube.setDoc).toHaveBeenCalledExactlyOnceWith('doc', reto([1, 5]))
  nube.emitir(foto(reto([1, 5]), false, true))
  expect(memoria.size).toBe(1)
  nube.emitir(foto(reto([1, 5])))
  expect(memoria.size).toBe(0)
})

test('si la cuenta ya tiene un reto, no lo pisa', () => {
  memoria.set('reto.v1.u', JSON.stringify(reto([1])))
  nube.emitir(foto(reto([1, 2, 3])))
  expect(visto).toEqual(reto([1, 2, 3]))
  expect(nube.setDoc).not.toHaveBeenCalled()
})

test('sin reto en ningún lado no hay nada que mostrar, y un error conserva el del teléfono', () => {
  nube.emitir(foto(null))
  expect(visto).toBeNull()
  expect(nube.setDoc).not.toHaveBeenCalled()
  memoria.set('reto.v1.u', JSON.stringify(reto([4])))
  vi.spyOn(console, 'error').mockImplementationOnce(() => {})
  nube.fallar(new Error('red'))
  expect(visto).toEqual(reto([4]))
})

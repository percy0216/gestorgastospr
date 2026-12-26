import { useSyncExternalStore } from 'react'
import type { Gasto } from './gastos'

// Etapa 1: los gastos viven en el teléfono. Firestore reemplazará solo este archivo.
const CLAVE = 'gastos.v1'

function leer(): Gasto[] {
  const texto = localStorage.getItem(CLAVE)
  return texto ? (JSON.parse(texto) as Gasto[]) : []
}

let gastos = leer()
const oyentes = new Set<() => void>()

function escribir(nuevos: Gasto[]) {
  localStorage.setItem(CLAVE, JSON.stringify(nuevos))
  gastos = nuevos
  oyentes.forEach((f) => f())
}

window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE) return
  gastos = leer()
  oyentes.forEach((f) => f())
})

export const useGastos = () =>
  useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => gastos,
  )

export const guardarGasto = (g: Gasto) => escribir([...gastos.filter((x) => x.id !== g.id), g])
export const eliminarGasto = (id: string) => escribir(gastos.filter((g) => g.id !== id))
export const agregarVarios = (nuevos: Gasto[]) => {
  const ids = new Set(nuevos.map((g) => g.id))
  escribir([...gastos.filter((g) => !ids.has(g.id)), ...nuevos])
}
export const quitarDonde = (f: (g: Gasto) => boolean) => escribir(gastos.filter((g) => !f(g)))

import { useState } from 'react'

/** Reto de ahorro de 52 semanas: la semana n se ahorra el monto inicial × n. No toca los gastos. */
export interface Reto {
  /** Monto de la semana 1 por persona, en céntimos. */
  inicial: number
  /** Primer día de la semana 1, "AAAA-MM-DD". */
  inicio: string
  /** Dos personas ahorran lo mismo: los totales se duplican. */
  pareja: boolean
  /** Semanas ya ahorradas, de 1 a 52. */
  marcadas: number[]
}

export const SEMANAS = Array.from({ length: 52 }, (_, i) => i + 1)
const sumar = (n: number[]) => n.reduce((a, b) => a + b, 0)

const personas = (r: Pick<Reto, 'pareja'>) => (r.pareja ? 2 : 1)
/** Lo que ahorra cada persona en la semana n. */
export const montoSemana = (r: Pick<Reto, 'inicial'>, n: number) => r.inicial * n
export const metaTotal = (r: Pick<Reto, 'inicial' | 'pareja'>) => r.inicial * sumar(SEMANAS) * personas(r)
export const ahorrado = (r: Reto) => r.inicial * sumar(r.marcadas) * personas(r)

const DIA = 86_400_000
const aDia = (fecha: string) => Date.parse(`${fecha.slice(0, 10)}T00:00Z`) / DIA

/** De 1 a 52; 0 si aún no empieza y 53 si ya pasaron todas. */
export const semanaActual = (inicio: string, hoy: string) =>
  Math.min(53, Math.max(0, Math.floor((aDia(hoy) - aDia(inicio)) / 7) + 1))

/** Primer día de la semana n. */
export const inicioSemana = (inicio: string, n: number) => new Date((aDia(inicio) + (n - 1) * 7) * DIA).toISOString().slice(0, 10)

export const alternarSemana = (r: Reto, n: number): Reto => ({
  ...r,
  marcadas: r.marcadas.includes(n) ? r.marcadas.filter((m) => m !== n) : [...r.marcadas, n].sort((a, b) => a - b),
})

const clave = (uid: string) => `reto.v1.${uid}`

function leer(uid: string): Reto | null {
  try {
    return JSON.parse(localStorage.getItem(clave(uid)) ?? 'null') as Reto | null
  } catch {
    return null
  }
}

/** Se guarda solo en este teléfono. null si el reto no está activo. */
export function useReto(uid: string) {
  const [reto, setReto] = useState(() => leer(uid))
  return {
    reto,
    cambiarReto(nuevo: Reto | null) {
      if (nuevo) localStorage.setItem(clave(uid), JSON.stringify(nuevo))
      else localStorage.removeItem(clave(uid))
      setReto(nuevo)
    },
  }
}

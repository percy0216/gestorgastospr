import { Bus, HeartPulse, House, type LucideIcon, Package, Utensils, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { categoriaPorId } from '../lib/gastos'

const ICONOS: Record<string, LucideIcon> = {
  comida: Utensils, transporte: Bus, casa: House, servicios: Zap, salud: HeartPulse, otros: Package,
}

export function IconoCategoria({ id }: { id: string }) {
  const c = categoriaPorId(id)
  const Icono = ICONOS[c.id] ?? Package
  return (
    <span
      aria-hidden
      className="grid size-11 shrink-0 place-items-center rounded-2xl"
      style={{ color: c.color, background: `color-mix(in srgb, ${c.color} 15%, transparent)` }}
    >
      <Icono size={22} strokeWidth={2.2} />
    </span>
  )
}

/** Cabecera de color a todo el ancho con la hoja de contenido montada encima. */
export function Pantalla({ cabecera, children }: { cabecera: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-marca">
      <header className="mx-auto w-full max-w-md px-5 pt-4 pb-7 text-white">{cabecera}</header>
      <div className="flex-1 rounded-t-[2rem] bg-hoja">
        <div className="mx-auto max-w-md px-5 pt-7 pb-36">{children}</div>
      </div>
    </main>
  )
}

export const botonRedondo =
  'grid size-12 place-items-center rounded-full bg-white/15 text-white active:bg-white/25 disabled:opacity-30 focus-visible:outline-white'

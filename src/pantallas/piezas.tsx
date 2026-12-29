import {
  ArrowDownLeft, ArrowLeft, Baby, Briefcase, Bus, Car, Coffee, Dumbbell, Gamepad2, Gift, GraduationCap, HeartPulse, House, type LucideIcon, Music, Package,
  PawPrint, Plane, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sparkles, Utensils, Wrench, Zap,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useCategorias } from '../lib/categorias'
import { type Categoria, type Origen, categoriaPorId, fechaLocal } from '../lib/gastos'

export const nombreMes = (mes: string) =>
  new Date(`${mes}-01T00:00`).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })

export function nombreDia(dia: string) {
  const ayer = new Date()
  ayer.setDate(ayer.getDate() - 1)
  if (dia === fechaLocal().slice(0, 10)) return 'Hoy'
  if (dia === fechaLocal(ayer).slice(0, 10)) return 'Ayer'
  return new Date(`${dia}T00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
}

export const nombreOrigen = (origen: Origen) => (origen === 'manual' ? '' : ` · ${origen === 'Otro' ? 'Otro banco' : origen}`)

export const ICONOS: Record<string, [string, LucideIcon]> = {
  comida: ['Cubiertos', Utensils], transporte: ['Bus', Bus], casa: ['Casa', House], servicios: ['Rayo', Zap], salud: ['Salud', HeartPulse], otros: ['Caja', Package],
  compras: ['Bolsa', ShoppingBag], mercado: ['Carrito', ShoppingCart], cafe: ['Café', Coffee], ropa: ['Ropa', Shirt], estudios: ['Estudios', GraduationCap], trabajo: ['Trabajo', Briefcase],
  auto: ['Auto', Car], viaje: ['Avión', Plane], celular: ['Celular', Smartphone], juegos: ['Juegos', Gamepad2], musica: ['Música', Music], deporte: ['Pesas', Dumbbell],
  mascota: ['Mascota', PawPrint], bebe: ['Bebé', Baby], regalo: ['Regalo', Gift], belleza: ['Brillo', Sparkles], arreglos: ['Herramienta', Wrench],
}

export function Insignia({ color, icono }: Pick<Categoria, 'color' | 'icono'>) {
  const Icono = ICONOS[icono]?.[1] ?? Package
  return (
    <span
      aria-hidden
      className="grid size-11 shrink-0 place-items-center rounded-2xl"
      style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}
    >
      <Icono size={22} strokeWidth={2.2} />
    </span>
  )
}

export function IconoCategoria({ id }: { id: string }) {
  return <Insignia {...categoriaPorId(useCategorias(), id)} />
}

export const IconoIngreso = () => (
  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#12a071]/15 text-[#12a071]">
    <ArrowDownLeft size={22} strokeWidth={2.2} />
  </span>
)

/** Foto de la cuenta de Google, o la inicial si no hay foto o no hay conexión. */
export function Avatar({ foto, nombre, className }: { foto: string; nombre: string; className: string }) {
  const [falla, setFalla] = useState(false)
  if (foto && !falla)
    return <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFalla(true)} className={`${className} shrink-0 rounded-full object-cover`} />
  return <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-full bg-lima font-semibold text-noche uppercase`}>{nombre.trim()[0] ?? '?'}</span>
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
  'grid size-12 shrink-0 place-items-center rounded-full bg-white/15 text-white active:bg-white/25 disabled:opacity-30 focus-visible:outline-white'

export const Volver = ({ a }: { a: string }) => <a href={a} aria-label="Volver" className={botonRedondo}><ArrowLeft size={22} /></a>

export const campo = 'mt-2 block min-h-14 w-full rounded-2xl border-2 bg-relieve px-4 text-base font-normal text-tinta placeholder:text-suave'

import { ArrowLeft, ChevronLeft, ChevronRight, Bell, Download, Fingerprint, type LucideIcon, Mail, Plus, RefreshCw, ScanLine } from 'lucide-react'
import {
  type Gasto, type Pendiente, agruparPorDia, categoriaPorId, dudaDe, fechaLocal, gastosDelMes, mesDe, moverMes, resumenPorCategoria, soles, sumar,
} from '../lib/gastos'
import { useActualizar } from '../lib/actualizar'
import { useInstalar } from '../lib/instalar'
import { IconoCategoria, Pantalla, botonRedondo } from './piezas'

const nombreMes = (mes: string) =>
  new Date(`${mes}-01T00:00`).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })

function nombreDia(dia: string) {
  const ayer = new Date()
  ayer.setDate(ayer.getDate() - 1)
  if (dia === fechaLocal().slice(0, 10)) return 'Hoy'
  if (dia === fechaLocal(ayer).slice(0, 10)) return 'Ayer'
  return new Date(`${dia}T00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
}

const cuantos = (n: number) => (n === 1 ? '1 gasto' : `${n} gastos`)

function ListaPorDia({ gastos }: { gastos: Gasto[] }) {
  return agruparPorDia(gastos).map(({ dia, lista }) => (
    <section key={dia} className="mt-5">
      <h3 className="flex justify-between text-sm text-suave">
        <span className="first-letter:uppercase">{nombreDia(dia)}</span>
        <span>{soles(sumar(lista))}</span>
      </h3>
      <ul className="mt-1">
        {lista.map((g) => (
          <li key={g.id}>
            <a href={`#/editar/${g.id}`} className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 active:bg-relieve">
              <IconoCategoria id={g.categoria} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{g.destinatario || categoriaPorId(g.categoria).nombre}</span>
                <span className="block text-sm text-suave">
                  {g.fecha.slice(11)}{g.origen !== 'manual' && ` · ${g.origen === 'Otro' ? 'Otro banco' : g.origen}`}
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap">{soles(g.monto)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  ))
}

function Interruptor({ icono: Icono, titulo, detalle, activo, ocupado, onClick }: { icono: LucideIcon; titulo: string; detalle: string; activo: boolean; ocupado?: boolean; onClick: () => void }) {
  return (
    <button role="switch" aria-checked={activo} disabled={ocupado} onClick={onClick} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-relieve px-4 py-3 text-left">
      <Icono aria-hidden size={22} className="shrink-0 text-enlace" />
      <span className="flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-suave">{detalle}</span>
      </span>
      <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${activo ? 'justify-end bg-enlace' : 'bg-suave/50'}`}>
        <span className="size-5 rounded-full bg-hoja" />
      </span>
    </button>
  )
}

function PorConfirmar({ pendientes, gastos, nombre }: { pendientes: Pendiente[]; gastos: Gasto[]; nombre: string }) {
  const orden = [...pendientes].sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <section className="mb-9">
      <h2 className="text-xl font-semibold tracking-tight">Por confirmar</h2>
      <p className="text-sm text-suave">Llegaron a tu correo. Toca uno para ponerle categoría.</p>
      <ul className="mt-3 divide-y divide-linea rounded-2xl bg-relieve px-4">
        {orden.map((p) => {
          const duda = dudaDe(p, gastos, nombre)
          return (
            <li key={p.id}>
              <a href={`#/pago/${p.id}`} className="flex min-h-18 items-center gap-3 py-3">
                <Mail aria-hidden size={22} className="shrink-0 text-enlace" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.destinatario || `Pago con ${p.origen}`}</span>
                  <span className="block text-sm text-suave">{nombreDia(p.fecha.slice(0, 10))}, {p.fecha.slice(11)} · {p.origen}</span>
                  {duda && <span className="block text-sm font-medium text-alerta">{duda}</span>}
                </span>
                <span className="font-semibold whitespace-nowrap">{p.monto ? soles(p.monto) : 'Sin monto'}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

interface Props {
  gastos: Gasto[]
  mes: string
  setMes: (mes: string) => void
  onFoto: (archivo: File) => void
  correo: string
  onSalir: () => void
  bloqueo: { disponible: boolean; activo: boolean }
  onBloqueo: () => void
  avisos: { disponible: boolean; activo: boolean; activando: boolean }
  onAvisos: () => void
  pendientes: Pendiente[]
  nombre: string
}

export function Inicio({ gastos, mes, setMes, onFoto, correo, onSalir, bloqueo, onBloqueo, avisos, onAvisos, pendientes, nombre }: Props) {
  const actualizar = useActualizar()
  const instalar = useInstalar()
  const delMes = gastosDelMes(gastos, mes)
  const resumen = resumenPorCategoria(delMes)
  const total = soles(sumar(delMes))

  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center justify-between">
            <button aria-label="Mes anterior" className={botonRedondo} onClick={() => setMes(moverMes(mes, -1))}><ChevronLeft /></button>
            <h1 className="font-medium first-letter:uppercase">{nombreMes(mes)}</h1>
            <button
              aria-label="Mes siguiente"
              className={botonRedondo}
              disabled={mes >= mesDe(fechaLocal())}
              onClick={() => setMes(moverMes(mes, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <p className="mt-6 text-white/80">Gastaste</p>
          <p className={`font-semibold tracking-tight ${total.length > 11 ? 'text-5xl' : 'text-6xl'}`}>{total}</p>
          {resumen.length > 0 && (
            <>
              <div aria-hidden className="mt-6 flex h-4 gap-1">
                {resumen.map(({ categoria: c, porcentaje }) => (
                  <span key={c.id} className="min-w-1.5 rounded-full ring-1 ring-white/70" style={{ flexGrow: porcentaje, flexBasis: 0, background: c.color }} />
                ))}
              </div>
              <p className="mt-3 text-sm text-white/80">
                {cuantos(delMes.length)}. Lo que más pesa es {resumen[0]!.categoria.nombre.toLowerCase()}.
              </p>
            </>
          )}
        </>
      }
    >
      {actualizar && (
        <button onClick={actualizar} className="mb-6 flex min-h-14 w-full items-center gap-3 rounded-2xl bg-relieve px-4 text-left font-semibold text-enlace">
          <RefreshCw aria-hidden size={20} className="shrink-0" />
          Hay una versión nueva. Actualizar
        </button>
      )}
      {pendientes.length > 0 && <PorConfirmar pendientes={pendientes} gastos={gastos} nombre={nombre} />}
      {delMes.length === 0 ? (
        <div className="py-6">
          <h2 className="text-2xl font-semibold tracking-tight">Aún no hay gastos este mes</h2>
          <p className="mt-2 text-suave">Elige la captura de un pago con Yape, BBVA o Interbank y la app completa el monto, la fecha y el nombre.</p>
        </div>
      ) : (
        <>
          <h2 className="text-xl font-semibold tracking-tight">En qué se va</h2>
          <ul className="mt-2">
            {resumen.map(({ categoria: c, total, porcentaje }) => (
              <li key={c.id}>
                <a href={`#/categoria/${c.id}`} className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 active:bg-relieve">
                  <IconoCategoria id={c.id} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-3">
                      <span className="font-medium">{c.nombre}</span>
                      <span className="font-semibold">{soles(total)}</span>
                    </span>
                    <span className="mt-1.5 flex items-center gap-3">
                      <span aria-hidden className="h-1.5 flex-1 rounded-full bg-linea">
                        <span className="block h-full min-w-1.5 rounded-full" style={{ width: `${porcentaje}%`, background: c.color }} />
                      </span>
                      <span className="w-9 text-right text-sm text-suave">{porcentaje < 1 ? '<1' : Math.round(porcentaje)}%</span>
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <h2 className="mt-9 text-xl font-semibold tracking-tight">Gastos</h2>
          <ListaPorDia gastos={delMes} />
        </>
      )}

      {instalar && (
        <button onClick={instalar} className="mt-8 flex min-h-16 w-full items-center gap-3 rounded-2xl bg-relieve px-4 py-3 text-left">
          <Download aria-hidden size={22} className="shrink-0 text-enlace" />
          <span>
            <span className="block font-semibold">Instalar en este teléfono</span>
            <span className="block text-sm text-suave">Así aparece al compartir desde Yape.</span>
          </span>
        </button>
      )}
      <div className={`${instalar ? 'mt-2.5' : 'mt-8'} space-y-2.5`}>
        {avisos.disponible && (
          <Interruptor icono={Bell} titulo="Recordatorios" detalle={avisos.activando ? 'Activando, espera un momento…' : 'Al llegar un pago por correo y cada noche a las 9.'} activo={avisos.activo} ocupado={avisos.activando} onClick={onAvisos} />
        )}
        {(bloqueo.disponible || bloqueo.activo) && (
          <Interruptor icono={Fingerprint} titulo="Bloquear con huella" detalle="La pide al abrir la app en este teléfono." activo={bloqueo.activo} onClick={onBloqueo} />
        )}
      </div>
      <p className="mt-8 flex items-center justify-between gap-3 text-sm text-suave">
        <span className="min-w-0 truncate">{correo}</span>
        <button className="min-h-12 shrink-0 font-semibold text-enlace" onClick={onSalir}>Cerrar sesión</button>
      </p>
      <p className="text-sm text-suave">Versión del {__VERSION__}</p>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
        <div className="mx-auto flex max-w-md gap-2.5 px-5 pt-3 pb-5">
          <label className="flex min-h-14 flex-1 items-center justify-center gap-2.5 rounded-2xl bg-lima font-semibold text-noche focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-enlace active:brightness-95">
            <ScanLine aria-hidden size={22} />
            Leer comprobante
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const archivo = e.target.files?.[0]
                e.target.value = '' // permite volver a elegir la misma imagen
                if (archivo) onFoto(archivo)
              }}
            />
          </label>
          <a href="#/nuevo" className="flex min-h-14 items-center justify-center gap-1.5 rounded-2xl bg-relieve px-5 font-semibold">
            <Plus aria-hidden size={20} />
            Gasto
          </a>
        </div>
      </div>
    </Pantalla>
  )
}

export function Categoria({ gastos, mes, id }: { gastos: Gasto[]; mes: string; id: string }) {
  const c = categoriaPorId(id)
  const suyos = gastosDelMes(gastos, mes).filter((g) => categoriaPorId(g.categoria).id === c.id)
  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <a href="#/" aria-label="Volver" className={botonRedondo}><ArrowLeft size={22} /></a>
            <h1 className="text-lg font-semibold">{c.nombre}</h1>
          </div>
          <p className="mt-6 text-5xl font-semibold tracking-tight">{soles(sumar(suyos))}</p>
          <p className="mt-2 text-white/80">{cuantos(suyos.length)} en {nombreMes(mes)}</p>
        </>
      }
    >
      <div className="-mt-5">
        {suyos.length ? <ListaPorDia gastos={suyos} /> : <p className="mt-5 text-suave">No hay gastos de esta categoría en el mes.</p>}
      </div>
    </Pantalla>
  )
}

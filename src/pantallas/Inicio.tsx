import { BellRing, ChevronLeft, ChevronRight, Mail, PiggyBank, Plus, RefreshCw, ScanLine } from 'lucide-react'
import {
  type Gasto, type Ingreso, type Pendiente, agruparPorDia, categoriaPorId, delMes as delMesDe, dudaDe, esAviso, fechaLocal, mesDe, moverMes, resumenPorCategoria, soles, sumar,
} from '../lib/gastos'
import { useActualizar } from '../lib/actualizar'
import { useCategorias } from '../lib/categorias'
import { type Reto, ahorrado, montoSemana, semanaActual } from '../lib/reto'
import { Avatar, IconoCategoria, IconoIngreso, Pantalla, Volver, botonRedondo, nombreDia, nombreMes, nombreOrigen } from './piezas'

const cuantos = (n: number) => (n === 1 ? '1 gasto' : `${n} gastos`)

function ListaPorDia({ gastos }: { gastos: Gasto[] }) {
  const categorias = useCategorias()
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
                <span className="block truncate font-medium">{g.destinatario || categoriaPorId(categorias, g.categoria).nombre}</span>
                <span className="block text-sm text-suave">
                  {g.fecha.slice(11)}{nombreOrigen(g.origen)}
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

interface PropsPorConfirmar {
  pendientes: Pendiente[]
  gastos: Gasto[]
  ingresos: Ingreso[]
  nombre: string
}

function PorConfirmar({ pendientes, gastos, ingresos, nombre }: PropsPorConfirmar) {
  const orden = [...pendientes].sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <section className="mb-9">
      <h2 className="text-xl font-semibold tracking-tight">Por confirmar</h2>
      <p className="text-sm text-suave">Detectados en tu correo o en tus avisos. Toca uno para guardarlo.</p>
      <ul className="mt-3 divide-y divide-linea rounded-2xl bg-relieve px-4">
        {orden.map((p) => {
          const duda = dudaDe(p, p.tipo ? ingresos : gastos, nombre)
          return (
            <li key={p.id}>
              <a href={`#/pago/${p.id}`} className="flex min-h-18 items-center gap-3 py-3">
                {p.tipo ? <IconoIngreso /> : esAviso(p.id) ? <BellRing aria-hidden size={22} className="shrink-0 text-enlace" /> : <Mail aria-hidden size={22} className="shrink-0 text-enlace" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.destinatario || `${p.tipo ? 'Ingreso en' : 'Pago con'} ${p.origen}`}</span>
                  <span className="block text-sm text-suave">{nombreDia(p.fecha.slice(0, 10))}, {p.fecha.slice(11)} · {p.tipo && 'Recibiste en '}{p.origen}</span>
                  {duda && <span className="block text-sm font-medium text-alerta">{duda}</span>}
                </span>
                <span className="font-semibold whitespace-nowrap">{p.tipo && '+ '}{p.monto ? soles(p.monto) : 'Sin monto'}</span>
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
  ingresos: Ingreso[]
  /** Lo que debería haber ahora; null si aún no se anotó un saldo. */
  saldo: number | null
  mes: string
  setMes: (mes: string) => void
  onFoto: (archivo: File) => void
  pendientes: Pendiente[]
  nombre: string
  foto: string
  reto: Reto | null
  /** En la app: falta algún permiso para detectar pagos. */
  faltaPermiso: boolean
}

function TarjetaReto({ reto }: { reto: Reto }) {
  const n = semanaActual(reto.inicio, fechaLocal())
  const estado =
    n === 0 ? 'Aún no empieza' : n > 52 ? 'Reto terminado' : reto.marcadas.includes(n) ? `Semana ${n} ahorrada` : `Esta semana te toca ${soles(montoSemana(reto, n))}`
  return (
    <a href="#/reto" className="mt-9 flex min-h-16 items-center gap-3 rounded-2xl bg-relieve px-4 py-3">
      <PiggyBank aria-hidden size={22} className="shrink-0 text-enlace" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Reto de ahorro</span>
        <span className="block text-sm text-suave">{estado}</span>
      </span>
      <span className="font-semibold whitespace-nowrap">{soles(ahorrado(reto))}</span>
    </a>
  )
}

const Dato = ({ a, titulo, valor }: { a: string; titulo: string; valor: string }) => (
  <a href={a} className="min-w-0 rounded-2xl bg-white/15 px-4 py-3 active:bg-white/25 focus-visible:outline-white">
    <span className="block text-sm text-white/80">{titulo}</span>
    <span className="block truncate text-lg font-semibold">{valor}</span>
  </a>
)

export function Inicio({ gastos, ingresos, saldo, mes, setMes, onFoto, pendientes, nombre, foto, reto, faltaPermiso }: Props) {
  const actualizar = useActualizar()
  const categorias = useCategorias()
  const delMes = delMesDe(gastos, mes)
  const resumen = resumenPorCategoria(delMes, categorias)
  const total = soles(sumar(delMes))

  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-1.5">
            <button aria-label="Mes anterior" className={botonRedondo} onClick={() => setMes(moverMes(mes, -1))}><ChevronLeft /></button>
            <h1 className="min-w-0 flex-1 text-center font-medium first-letter:uppercase">{nombreMes(mes).replace(' de ', ' ')}</h1>
            <button
              aria-label="Mes siguiente"
              className={botonRedondo}
              disabled={mes >= mesDe(fechaLocal())}
              onClick={() => setMes(moverMes(mes, 1))}
            >
              <ChevronRight />
            </button>
            <a href="#/perfil" aria-label="Mi perfil" className="ml-2 rounded-full ring-2 ring-white/70 focus-visible:outline-white">
              <Avatar foto={foto} nombre={nombre} className="size-12 text-lg" />
            </a>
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
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Dato a="#/ingresos" titulo="Recibiste" valor={soles(sumar(delMesDe(ingresos, mes)))} />
            <Dato a="#/saldo" titulo="Tienes ahora" valor={saldo === null ? 'Anotar saldo' : soles(saldo)} />
          </div>
        </>
      }
    >
      {actualizar && (
        <button onClick={actualizar} className="mb-6 flex min-h-14 w-full items-center gap-3 rounded-2xl bg-relieve px-4 text-left font-semibold text-enlace">
          <RefreshCw aria-hidden size={20} className="shrink-0" />
          Hay una versión nueva. Actualizar
        </button>
      )}
      {faltaPermiso && (
        <a href="#/avisos" className="mb-6 flex min-h-14 items-center gap-3 rounded-2xl bg-relieve px-4 py-3 font-semibold text-enlace">
          <BellRing aria-hidden size={20} className="shrink-0" />
          Activa la detección de tus pagos
        </a>
      )}
      {pendientes.length > 0 && <PorConfirmar pendientes={pendientes} gastos={gastos} ingresos={ingresos} nombre={nombre} />}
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

      {reto && <TarjetaReto reto={reto} />}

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
            Anotar
          </a>
        </div>
      </div>
    </Pantalla>
  )
}

export function Categoria({ gastos, mes, id }: { gastos: Gasto[]; mes: string; id: string }) {
  const categorias = useCategorias()
  const c = categoriaPorId(categorias, id)
  const suyos = delMesDe(gastos, mes).filter((g) => categoriaPorId(categorias, g.categoria).id === c.id)
  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/" />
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

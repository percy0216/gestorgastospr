import { Bell, BellRing, ChevronRight, Clock, Download, Fingerprint, type LucideIcon, PiggyBank, ReceiptText, Smartphone, Tags } from 'lucide-react'
import type { ReactNode } from 'react'
import type { useAvisos } from '../lib/avisos'
import { useCategorias } from '../lib/categorias'
import { useInstalar } from '../lib/instalar'
import { type EstadoBancos, esApp, pedir } from '../lib/nativo'
import { Avatar, Pantalla, Volver } from './piezas'

const fila = 'flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left'

function Texto({ icono: Icono, titulo, detalle }: { icono: LucideIcon; titulo: string; detalle: string }) {
  return (
    <>
      <Icono aria-hidden size={22} className="shrink-0 text-enlace" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-suave">{detalle}</span>
      </span>
    </>
  )
}

interface PropsInterruptor {
  icono: LucideIcon
  titulo: string
  detalle: string
  activo: boolean
  ocupado?: boolean
  onClick: () => void
}

function Interruptor({ activo, ocupado, onClick, ...texto }: PropsInterruptor) {
  return (
    <button role="switch" aria-checked={activo} disabled={ocupado} onClick={onClick} className={fila}>
      <Texto {...texto} />
      <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${activo ? 'justify-end bg-enlace' : 'bg-suave/50'}`}>
        <span className="size-5 rounded-full bg-hoja" />
      </span>
    </button>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
      <div className="mt-3 divide-y divide-linea rounded-2xl bg-relieve">{children}</div>
    </section>
  )
}

const HORAS = Array.from({ length: 18 }, (_, i) => i + 6)
const nombreHora = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`

interface Props {
  nombre: string
  correo: string
  foto: string
  cuantosMovimientos: number
  conReto: boolean
  bloqueo: { disponible: boolean; activo: boolean }
  onBloqueo: () => void
  avisos: ReturnType<typeof useAvisos>
  /** Solo en la app de Android. */
  bancos: EstadoBancos | null
  onAvisos: () => void
  onDescargar: () => void
  onSalir: () => void
}

export function Perfil({ nombre, correo, foto, cuantosMovimientos, conReto, bloqueo, onBloqueo, avisos, onAvisos, bancos, onDescargar, onSalir }: Props) {
  const instalar = useInstalar()
  const categorias = useCategorias()
  const conHuella = bloqueo.disponible || bloqueo.activo

  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/" />
            <h1 className="text-lg font-semibold">Mi perfil</h1>
          </div>
          <div className="mt-6 flex items-center gap-4">
            <Avatar foto={foto} nombre={nombre || correo} className="size-16 text-2xl" />
            <div className="min-w-0">
              {nombre && <p className="truncate text-xl font-semibold">{nombre}</p>}
              <p className="truncate text-sm text-white/80">{correo}</p>
            </div>
          </div>
        </>
      }
    >
      <Grupo titulo="Tus gastos">
        <a href="#/categorias" className={fila}>
          <Texto icono={Tags} titulo="Categorías" detalle={categorias.map((c) => c.nombre).slice(0, 3).join(', ') + (categorias.length > 3 ? '…' : '')} />
          <ChevronRight aria-hidden size={20} className="shrink-0 text-suave" />
        </a>
        <button onClick={onDescargar} disabled={!cuantosMovimientos} className={`${fila} disabled:opacity-60`}>
          <Texto icono={Download} titulo="Descargar mis movimientos" detalle={cuantosMovimientos ? 'Gastos e ingresos, en un archivo para Excel.' : 'Todavía no hay nada.'} />
        </button>
      </Grupo>

      <Grupo titulo="Ahorro">
        <a href="#/reto" className={fila}>
          <Texto icono={PiggyBank} titulo="Reto de 52 semanas" detalle={conReto ? 'Activo. Mira tu avance.' : 'Ahorra un poco más cada semana.'} />
          <ChevronRight aria-hidden size={20} className="shrink-0 text-suave" />
        </a>
      </Grupo>

      {(avisos.disponible || conHuella) && (
        <Grupo titulo="En este teléfono">
          {bancos && (
            <a href="#/avisos" className={fila}>
              <Texto icono={BellRing} titulo="Avisos de tus bancos" detalle={bancos.permiso ? 'Detecta tus pagos al instante.' : 'Falta activarlo.'} />
              <ChevronRight aria-hidden size={20} className="shrink-0 text-suave" />
            </a>
          )}
          {avisos.disponible && (
            <Interruptor
              icono={Bell}
              titulo={esApp ? 'Resumen del día' : 'Recordatorios'}
              detalle={avisos.activando ? 'Activando, espera un momento…' : esApp ? 'Cada noche lo de hoy, y los domingos el cuadre.' : 'Al llegar un pago por correo y una vez al día.'}
              activo={avisos.activo}
              ocupado={avisos.activando}
              onClick={onAvisos}
            />
          )}
          {avisos.activo && (
            <label className={fila}>
              <Texto icono={Clock} titulo={esApp ? 'Hora del resumen' : 'Hora del recordatorio'} detalle={esApp ? 'Mejor de noche, al cerrar el día.' : 'Para ponerte al día con lo que falte.'} />
              <select
                value={avisos.hora}
                onChange={(e) => avisos.cambiarHora(Number(e.target.value))}
                className="min-h-12 shrink-0 rounded-xl bg-hoja px-3 font-semibold"
              >
                {HORAS.map((h) => <option key={h} value={h}>{nombreHora(h)}</option>)}
              </select>
            </label>
          )}
          {avisos.activo && esApp && (
            <button onClick={() => void pedir('resumen').catch((e) => console.error(e))} className={fila}>
              <Texto icono={ReceiptText} titulo="Ver mi resumen ahora" detalle="Te llega como notificación." />
            </button>
          )}
          {conHuella && (
            <Interruptor icono={Fingerprint} titulo="Bloquear con huella" detalle="La pide al abrir la app." activo={bloqueo.activo} onClick={onBloqueo} />
          )}
        </Grupo>
      )}

      {instalar && (
        <Grupo titulo="La app">
          <button onClick={instalar} className={fila}>
            <Texto icono={Smartphone} titulo="Instalar en este teléfono" detalle="Así aparece al compartir desde Yape." />
          </button>
        </Grupo>
      )}

      <button onClick={onSalir} className="min-h-14 w-full rounded-2xl bg-relieve font-semibold text-enlace">Cerrar sesión</button>
      <p className="mt-4 text-center text-sm text-suave">Versión del {__VERSION__}</p>
    </Pantalla>
  )
}

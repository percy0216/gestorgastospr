import { Check, Settings2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { fechaLocal, leerMonto, montoEditable, soles } from '../lib/gastos'
import { type Reto, SEMANAS, ahorrado, inicioSemana, metaTotal, montoSemana, semanaActual } from '../lib/reto'
import { Pantalla, Volver, botonRedondo, campo } from './piezas'

const nombreFecha = (dia: string) => new Date(`${dia}T00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
const hoy = () => fechaLocal().slice(0, 10)

function Datos({ filas }: { filas: [string, string][] }) {
  return (
    <dl className="divide-y divide-linea rounded-2xl bg-relieve px-4">
      {filas.map(([nombre, valor]) => (
        <div key={nombre} className="flex justify-between gap-3 py-3">
          <dt className="text-suave">{nombre}</dt>
          <dd className="font-semibold whitespace-nowrap">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

export function PantallaReto({ reto, onSemana }: { reto: Reto; onSemana: (n: number) => void }) {
  const actual = semanaActual(reto.inicio, hoy())
  const enCurso = actual >= 1 && actual <= 52
  const [llevo, meta] = [ahorrado(reto), metaTotal(reto)]
  const cadaUno = reto.pareja ? ' cada uno' : ''

  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/" />
            <h1 className="flex-1 text-lg font-semibold">Reto de ahorro</h1>
            <a href="#/reto/ajustes" aria-label="Ajustes del reto" className={botonRedondo}><Settings2 size={20} /></a>
          </div>
          <p className="mt-6 text-white/80">{reto.pareja ? 'Han ahorrado' : 'Has ahorrado'}</p>
          <p className="text-5xl font-semibold tracking-tight">{soles(llevo)}</p>
          <div role="progressbar" aria-label="Avance del reto" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor((llevo / meta) * 100)} className="mt-5 h-4 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-lima" style={{ width: `${(llevo / meta) * 100}%` }} />
          </div>
          <p className="mt-3 text-sm text-white/80">de {soles(meta)}. {reto.marcadas.length} de 52 semanas.</p>
        </>
      }
    >
      <Datos
        filas={[
          ['Monto inicial', soles(reto.inicial) + cadaUno],
          enCurso
            ? [`Esta semana (${actual})`, soles(montoSemana(reto, actual)) + cadaUno]
            : ['Esta semana', actual ? 'Reto terminado' : `Empieza el ${nombreFecha(reto.inicio)}`],
          ['Semana 52', soles(montoSemana(reto, 52)) + cadaUno],
          [reto.pareja ? 'Total final entre los dos' : 'Total final', soles(meta)],
        ]}
      />

      <h2 className="mt-9 text-xl font-semibold tracking-tight">Semanas</h2>
      <ul className="mt-2">
        {SEMANAS.map((n) => (
          <li key={n}>
            <label className={`-mx-3 flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 py-2 ${n === actual ? 'border-enlace bg-relieve' : 'border-transparent'}`}>
              <input type="checkbox" checked={reto.marcadas.includes(n)} onChange={() => onSemana(n)} className="size-6 shrink-0 accent-enlace" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Semana {n}</span>
                <span className="block text-sm text-suave">{n === actual ? 'Esta semana' : `Desde el ${nombreFecha(inicioSemana(reto.inicio, n))}`}</span>
              </span>
              <span className={`font-semibold whitespace-nowrap ${reto.marcadas.includes(n) ? 'text-enlace' : ''}`}>{soles(montoSemana(reto, n))}</span>
            </label>
          </li>
        ))}
      </ul>

      {enCurso && !reto.marcadas.includes(actual) && (
        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button onClick={() => onSemana(actual)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">
              <Check aria-hidden size={22} />
              Ya ahorré {soles(montoSemana(reto, actual))}
            </button>
          </div>
        </div>
      )}
    </Pantalla>
  )
}

const OPCIONES = [100, 200, 300]

interface PropsAjustes {
  /** Sin reto se crea uno. */
  reto: Reto | null
  onGuardar: (r: Reto) => void
  onQuitar: () => void
}

export function AjustesReto({ reto, onGuardar, onQuitar }: PropsAjustes) {
  const [opcion, setOpcion] = useState(reto ? (OPCIONES.includes(reto.inicial) ? reto.inicial : 0) : 100)
  const [libre, setLibre] = useState(reto && !OPCIONES.includes(reto.inicial) ? montoEditable(reto.inicial) : '')
  const [inicio, setInicio] = useState(reto?.inicio ?? hoy())
  const [pareja, setPareja] = useState(reto?.pareja ?? false)
  const [intentado, setIntentado] = useState(false)
  const [quitando, setQuitando] = useState(false)
  const inicial = opcion || leerMonto(libre)

  function enviar(e: FormEvent) {
    e.preventDefault()
    setIntentado(true)
    if (!inicial) document.getElementById('libre')?.focus()
    if (inicial && inicio) onGuardar({ inicial, inicio, pareja, marcadas: reto?.marcadas ?? [] })
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Pantalla
        cabecera={
          <>
            <div className="flex items-center gap-3">
              <Volver a={reto ? '#/reto' : '#/perfil'} />
              <h1 className="text-lg font-semibold">{reto ? 'Ajustes del reto' : 'Reto de ahorro'}</h1>
            </div>
            {!reto && <p className="mt-5 text-white/85">Durante 52 semanas ahorras un poco más cada vez: la semana 1 el monto inicial, la 2 el doble, la 3 el triple.</p>}
          </>
        }
      >
        <fieldset>
          <legend className="text-lg font-semibold">¿Con cuánto empiezas?</legend>
          <div className="mt-3 grid grid-cols-4 gap-2.5">
            {[...OPCIONES, 0].map((o) => (
              <button key={o} type="button" aria-pressed={opcion === o} onClick={() => setOpcion(o)} className={`min-h-14 rounded-2xl border-2 bg-relieve font-semibold ${opcion === o ? 'border-enlace text-enlace' : 'border-transparent'}`}>
                {o ? `S/ ${o / 100}` : 'Otro'}
              </button>
            ))}
          </div>
        </fieldset>
        {opcion === 0 && (
          <div className="mt-4">
            <label htmlFor="libre" className="font-semibold">Monto inicial en soles</label>
            <input
              id="libre"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={libre}
              onChange={(e) => setLibre(e.target.value)}
              aria-invalid={intentado && !inicial}
              aria-describedby="error-libre"
              className={`${campo} ${intentado && !inicial ? 'border-alerta' : 'border-transparent'}`}
            />
            <p id="error-libre" className="mt-2 text-sm text-alerta">{intentado && !inicial && 'Escribe un monto mayor que 0, por ejemplo 1.50.'}</p>
          </div>
        )}

        <div className="mt-7">
          <label htmlFor="inicio" className="font-semibold">Fecha de inicio</label>
          <input id="inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} aria-invalid={!inicio} aria-describedby="error-inicio" className={`${campo} ${inicio ? 'border-transparent' : 'border-alerta'}`} />
          <p id="error-inicio" className="text-sm text-alerta">{!inicio && <span className="mt-2 block">Indica cuándo empieza.</span>}</p>
        </div>

        <label className="mt-7 flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl bg-relieve px-4 py-3">
          <input type="checkbox" checked={pareja} onChange={(e) => setPareja(e.target.checked)} className="size-6 shrink-0 accent-enlace" />
          <span>
            <span className="block font-semibold">En pareja</span>
            <span className="block text-sm text-suave">Los dos ahorran lo mismo y el total se duplica.</span>
          </span>
        </label>

        {inicial && (
          <section className="mt-7">
            <h2 className="mb-3 text-lg font-semibold">Así terminaría</h2>
            <Datos
              filas={[
                ['Semana 52', soles(montoSemana({ inicial }, 52)) + (pareja ? ' cada uno' : '')],
                [pareja ? 'Total final entre los dos' : 'Total final', soles(metaTotal({ inicial, pareja }))],
              ]}
            />
            {reto && reto.marcadas.length > 0 && inicial !== reto.inicial && (
              <p className="mt-3 text-sm text-suave">Las semanas ya marcadas se recalculan con el monto nuevo.</p>
            )}
          </section>
        )}

        {reto && !quitando && (
          <button type="button" onClick={() => setQuitando(true)} className="mt-7 min-h-12 font-semibold text-alerta">Quitar el reto</button>
        )}
        {quitando && (
          <section role="alert" className="mt-7 rounded-2xl bg-relieve p-4">
            <p className="font-semibold">¿Quitar el reto?</p>
            <p className="mt-1 text-sm text-suave">Se borra tu avance. Tus gastos no cambian.</p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" autoFocus onClick={() => setQuitando(false)} className="min-h-12 flex-1 rounded-xl bg-hoja font-semibold">Conservar</button>
              <button type="button" onClick={onQuitar} className="min-h-12 flex-1 rounded-xl bg-hoja font-semibold text-alerta">Quitar</button>
            </div>
          </section>
        )}

        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button className="min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">{reto ? 'Guardar cambios' : 'Empezar el reto'}</button>
          </div>
        </div>
      </Pantalla>
    </form>
  )
}

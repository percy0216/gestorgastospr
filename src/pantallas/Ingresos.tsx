import { Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { type Ingreso, agruparPorDia, delMes, montoEditable, soles, sumar } from '../lib/gastos'
import { leerSaldo } from '../lib/saldo'
import { IconoIngreso, Pantalla, Volver, nombreDia, nombreMes, nombreOrigen } from './piezas'

export function ListaIngresos({ ingresos, mes }: { ingresos: Ingreso[]; mes: string }) {
  const suyos = delMes(ingresos, mes)
  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/" />
            <h1 className="text-lg font-semibold">Ingresos</h1>
          </div>
          <p className="mt-6 text-5xl font-semibold tracking-tight">{soles(sumar(suyos))}</p>
          <p className="mt-2 text-white/80">Recibiste en {nombreMes(mes)}</p>
        </>
      }
    >
      <div className="-mt-5">
        {suyos.length === 0 && <p className="mt-5 text-suave">Aún no hay ingresos este mes. Anota tu sueldo, un pago o lo que te devolvieron.</p>}
        {agruparPorDia(suyos).map(({ dia, lista }) => (
          <section key={dia} className="mt-5">
            <h2 className="flex justify-between text-sm text-suave">
              <span className="first-letter:uppercase">{nombreDia(dia)}</span>
              <span>{soles(sumar(lista))}</span>
            </h2>
            <ul className="mt-1">
              {lista.map((i) => (
                <li key={i.id}>
                  <a href={`#/ingreso/${i.id}`} className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 active:bg-relieve">
                    <IconoIngreso />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{i.destinatario || 'Ingreso'}</span>
                      <span className="block text-sm text-suave">{i.fecha.slice(11)}{nombreOrigen(i.origen)}</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap">{soles(i.monto)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
        <div className="mx-auto max-w-md px-5 pt-3 pb-5">
          <a href="#/nuevo/ingreso" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">
            <Plus aria-hidden size={20} />
            Añadir ingreso
          </a>
        </div>
      </div>
    </Pantalla>
  )
}

interface PropsSaldo {
  /** Lo que la app calcula ahora; null si nunca se anotó un saldo. */
  calculado: number | null
  porConfirmar: number
  onGuardar: (monto: number) => void
}

export function PantallaSaldo({ calculado, porConfirmar, onGuardar }: PropsSaldo) {
  const [texto, setTexto] = useState(calculado === null || calculado < 0 ? '' : montoEditable(calculado))
  const [intentado, setIntentado] = useState(false)
  const monto = leerSaldo(texto)
  const diferencia = calculado === null || monto === null ? 0 : monto - calculado

  function enviar(e: FormEvent) {
    e.preventDefault()
    setIntentado(true)
    if (monto === null) document.getElementById('saldo')?.focus()
    else onGuardar(monto)
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Pantalla
        cabecera={
          <>
            <div className="flex items-center gap-3">
              <Volver a="#/" />
              <h1 className="text-lg font-semibold">Tu saldo</h1>
            </div>
            <label htmlFor="saldo" className="mt-6 block text-center text-white/80">Cuánto tienes ahora</label>
            <div className="flex items-baseline justify-center gap-2">
              <span aria-hidden className="text-3xl font-medium text-white/80">S/</span>
              <input
                id="saldo"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                aria-invalid={intentado && monto === null}
                aria-describedby="error-saldo"
                className="field-sizing-content max-w-[75%] min-w-28 bg-transparent text-6xl font-semibold tracking-tight caret-lima outline-none placeholder:text-white/45"
              />
            </div>
            <p id="error-saldo" className="mt-2 text-center text-sm font-medium text-lima">
              {intentado && monto === null && 'Escribe el monto sin comas, por ejemplo 1240.50.'}
            </p>
          </>
        }
      >
        {diferencia !== 0 && (
          <div role="status" className="mb-7 rounded-2xl bg-relieve p-4">
            <p className="font-semibold">{diferencia < 0 ? 'Faltan' : 'Sobran'} {soles(Math.abs(diferencia))}</p>
            <p className="mt-1 text-sm text-suave">
              La app calculaba {soles(calculado!)}. {diferencia < 0 ? 'Quizá olvidaste anotar un gasto.' : 'Quizá olvidaste anotar un ingreso.'} Si guardas, se queda con el monto que escribiste.
            </p>
          </div>
        )}
        <h2 className="text-lg font-semibold tracking-tight">Cómo funciona</h2>
        <ul className="mt-3 space-y-3 text-suave">
          <li>Suma lo que ves hoy en tus bancos y tu efectivo, y escríbelo arriba.</li>
          <li>Desde ese momento, cada ingreso lo sube y cada gasto lo baja.</li>
          <li>Vuelve cuando quieras y escribe tu saldo real: verás si algo se te pasó.</li>
        </ul>
        {porConfirmar > 0 && (
          <p className="mt-6 font-medium text-alerta">
            {porConfirmar === 1 ? 'Hay 1 movimiento por confirmar que todavía no cuenta.' : `Hay ${porConfirmar} movimientos por confirmar que todavía no cuentan.`}
          </p>
        )}
        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button className="min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">Guardar saldo</button>
          </div>
        </div>
      </Pantalla>
    </form>
  )
}

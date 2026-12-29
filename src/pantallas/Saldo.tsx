import { CircleCheck, Scale } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { soles, sumar } from '../lib/gastos'
import { CUENTAS, type Cuenta, type Partes, type Saldo, leerSaldo } from '../lib/saldo'
import { Pantalla, Volver, campo, nombreDia } from './piezas'

const LISTA = Object.entries(CUENTAS) as [Cuenta, string][]

interface Props {
  anterior: Saldo | null
  /** Lo que la app calcula ahora; null si nunca se anotó un saldo. */
  calculado: number | null
  porConfirmar: number
  onGuardar: (monto: number, partes: Partes) => void
}

export function PantallaSaldo({ anterior, calculado, porConfirmar, onGuardar }: Props) {
  const [textos, setTextos] = useState<Partial<Record<Cuenta, string>>>({})
  const [intentado, setIntentado] = useState(false)

  const escritas = LISTA.filter(([c]) => textos[c]?.trim()).map(([cuenta]) => ({ cuenta, monto: leerSaldo(textos[cuenta]!) }))
  const total = sumar(escritas.map(({ monto }) => ({ monto: monto ?? 0 })))
  const vacia = (c: Cuenta) => !textos[c]?.trim()
  /** Olvidar una cuenta que tenía dinero haría parecer que falta todo ese monto. */
  const olvidada = (c: Cuenta) => vacia(c) && (anterior?.partes?.[c] ?? 0) > 0
  const error = (c: Cuenta) =>
    !vacia(c) && leerSaldo(textos[c]!) === null ? 'Escribe el monto sin comas, por ejemplo 1240.50.' : olvidada(c) ? 'Falta esta. Si ya no tienes nada, escribe 0.' : null
  const completo = escritas.length > 0 && LISTA.every(([c]) => !error(c))
  const diferencia = calculado === null ? 0 : total - calculado

  function enviar(e: FormEvent) {
    e.preventDefault()
    setIntentado(true)
    if (completo) return onGuardar(total, Object.fromEntries(escritas.map(({ cuenta, monto }) => [cuenta, monto])) as Partes)
    document.getElementById(`saldo-${LISTA.find(([c]) => error(c))?.[0] ?? LISTA[0]![0]}`)?.focus()
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Pantalla
        cabecera={
          <>
            <div className="flex items-center gap-3">
              <Volver a="#/" />
              <h1 className="text-lg font-semibold">{calculado === null ? 'Tu saldo' : 'Cuadrar con tus bancos'}</h1>
            </div>
            <p className="mt-6 text-white/80">Tienes en total</p>
            <p className="text-5xl font-semibold tracking-tight">{soles(total)}</p>
            <p className="mt-2 text-white/80">
              {anterior ? `La app calcula ${soles(calculado!)}. Último cuadre: ${nombreDia(anterior.fecha.slice(0, 10)).toLowerCase()}.` : 'Desde hoy, cada ingreso lo sube y cada gasto lo baja.'}
            </p>
          </>
        }
      >
        <div role="status">
          {calculado !== null && completo && (
            <div className="mb-7 flex gap-3 rounded-2xl bg-relieve p-4">
              {diferencia === 0 ? <CircleCheck aria-hidden className="shrink-0 text-enlace" /> : <Scale aria-hidden className="shrink-0 text-enlace" />}
              <div>
                <p className="font-semibold">{diferencia === 0 ? 'Todo cuadra' : `${diferencia < 0 ? 'Faltan' : 'Sobran'} ${soles(Math.abs(diferencia))}`}</p>
                <p className="mt-1 text-sm text-suave">
                  {diferencia === 0
                    ? 'Lo que tienes coincide con lo que registraste.'
                    : `${diferencia < 0 ? 'Quizá olvidaste anotar un gasto.' : 'Quizá olvidaste anotar un ingreso.'} Búscalo y anótalo, o guarda para quedarte con el saldo real.`}
                </p>
              </div>
            </div>
          )}
        </div>
        {porConfirmar > 0 && (
          <a href="#/" className="mb-7 block font-medium text-alerta underline underline-offset-4">
            {porConfirmar === 1 ? 'Hay 1 movimiento por confirmar que todavía no cuenta. Confírmalo primero.' : `Hay ${porConfirmar} movimientos por confirmar que todavía no cuentan. Confírmalos primero.`}
          </a>
        )}
        <h2 className="text-lg font-semibold tracking-tight">¿Cuánto tienes ahora?</h2>
        <p className="text-suave">Mira cada app y copia tu saldo. Deja vacías las que no uses.</p>
        <div className="mt-5 space-y-5">
          {LISTA.map(([c, nombre]) => {
            const previo = anterior?.partes?.[c]
            const falla = intentado ? error(c) : null
            return (
              <div key={c}>
                <label htmlFor={`saldo-${c}`} className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{nombre}</span>
                  {previo !== undefined && <span className="text-sm text-suave">La última vez, {soles(previo)}</span>}
                </label>
                <input
                  id={`saldo-${c}`}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={textos[c] ?? ''}
                  onChange={(e) => setTextos({ ...textos, [c]: e.target.value })}
                  aria-invalid={falla !== null}
                  aria-describedby={`error-${c}`}
                  className={`${campo} ${falla ? 'border-alerta' : 'border-transparent'}`}
                />
                <p id={`error-${c}`} className="text-sm text-alerta">{falla && <span className="mt-2 block">{falla}</span>}</p>
              </div>
            )
          })}
        </div>
        {intentado && escritas.length === 0 && <p className="mt-5 text-sm text-alerta">Escribe al menos un saldo.</p>}
        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button className="min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">Guardar saldo</button>
          </div>
        </div>
      </Pantalla>
    </form>
  )
}

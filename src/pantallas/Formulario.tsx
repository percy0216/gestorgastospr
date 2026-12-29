import { CopyCheck, Trash2, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useCategorias } from '../lib/categorias'
import { type Gasto, leerMonto, montoEditable, soles } from '../lib/gastos'
import { Insignia, Pantalla, Volver, botonRedondo, campo } from './piezas'

export type Valores = Pick<Gasto, 'monto' | 'fecha' | 'destinatario' | 'categoria'>

interface Props {
  /** Dinero que entra: no lleva categoría. */
  ingreso?: boolean
  /** Permite cambiar entre gasto e ingreso sin perder lo escrito. */
  onTipo?: (ingreso: boolean) => void
  titulo: string
  boton: string
  detalle?: string
  /** Captura leída, para comparar los datos antes de guardar. */
  foto?: string
  duplicado?: Gasto
  inicial: { monto: number | null; fecha: string | null; destinatario: string; categoria: string | null }
  onGuardar: (v: Valores) => void
  onEliminar?: () => void
  textoEliminar?: string
}

export function Formulario({ ingreso = false, onTipo, titulo, boton, detalle, foto, duplicado, inicial, onGuardar, onEliminar, textoEliminar = ingreso ? 'Eliminar ingreso' : 'Eliminar gasto' }: Props) {
  const categorias = useCategorias()
  const [monto, setMonto] = useState(inicial.monto === null ? '' : montoEditable(inicial.monto))
  const [fecha, setFecha] = useState(inicial.fecha ?? '')
  const [destinatario, setDestinatario] = useState(inicial.destinatario)
  const [categoria, setCategoria] = useState(inicial.categoria)
  const [intentado, setIntentado] = useState(false)
  const [ampliada, setAmpliada] = useState(false)

  const centimos = leerMonto(monto)
  const sinLeer = foto && [inicial.monto === null && 'el monto', !inicial.fecha && 'la fecha'].filter(Boolean).join(' ni ')

  function enviar(e: FormEvent) {
    e.preventDefault()
    setIntentado(true)
    if (centimos === null) document.getElementById('monto')?.focus()
    if (centimos === null || !fecha || (!ingreso && !categoria)) return
    onGuardar({ monto: centimos, fecha, destinatario: destinatario.trim(), categoria: categoria ?? '' })
  }

  const barra = (
    <div className="flex items-center gap-3">
      <Volver a="#/" />
      <div className="min-w-0 flex-1">
        <h1 className="text-lg font-semibold">{titulo}</h1>
        {detalle && <p className="truncate text-sm text-white/80">{detalle}</p>}
      </div>
      {foto && (
        <button type="button" aria-label="Ampliar comprobante" onClick={() => setAmpliada(true)} className="rounded-xl focus-visible:outline-white">
          <img src={foto} alt="" className="h-14 w-11 rounded-xl border-2 border-white object-cover object-[50%_30%]" />
        </button>
      )}
      {onEliminar && (
        <button type="button" aria-label={textoEliminar} onClick={onEliminar} className={botonRedondo}><Trash2 size={20} /></button>
      )}
    </div>
  )

  const visor = foto && ampliada && (
    <button
      type="button"
      autoFocus
      aria-label="Cerrar comprobante"
      onClick={() => setAmpliada(false)}
      onKeyDown={(e) => e.key === 'Escape' && setAmpliada(false)}
      className="fixed inset-0 z-30 grid place-items-center bg-noche/95 p-4"
    >
      <img src={foto} alt="Comprobante" className="max-h-[92dvh] max-w-full rounded-2xl" />
      <X aria-hidden className="absolute top-5 right-5 size-11 rounded-full bg-white p-2.5 text-noche" />
    </button>
  )

  if (duplicado)
    return (
      <Pantalla cabecera={barra}>
        <CopyCheck aria-hidden size={40} className="text-enlace" />
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">Este comprobante ya está registrado</h2>
        <p className="mt-2 text-suave">
          {soles(duplicado.monto)}{duplicado.destinatario && ` a ${duplicado.destinatario}`}. No se guardó otra vez.
        </p>
        <a href={`#/editar/${duplicado.id}`} className="mt-6 flex min-h-14 items-center justify-center rounded-2xl bg-relieve font-semibold">
          Ver ese gasto
        </a>
        {visor}
      </Pantalla>
    )

  return (
    <form onSubmit={enviar} noValidate>
      <Pantalla
        cabecera={
          <>
            {barra}
            {onTipo && (
              <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-white/15 p-1">
                {[false, true].map((esIngreso) => (
                  <button
                    key={String(esIngreso)}
                    type="button"
                    aria-pressed={ingreso === esIngreso}
                    onClick={() => onTipo(esIngreso)}
                    className={`min-h-12 rounded-xl font-semibold focus-visible:outline-white ${ingreso === esIngreso ? 'bg-white text-noche' : 'text-white'}`}
                  >
                    {esIngreso ? 'Ingreso' : 'Gasto'}
                  </button>
                ))}
              </div>
            )}
            <label htmlFor="monto" className="mt-6 block text-center text-white/80">Monto</label>
            <div className="flex items-baseline justify-center gap-2">
              <span aria-hidden className="text-3xl font-medium text-white/80">S/</span>
              <input
                id="monto"
                inputMode="decimal"
                autoComplete="off"
                autoFocus={inicial.monto === null}
                placeholder="0.00"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                aria-invalid={intentado && centimos === null}
                aria-describedby="error-monto"
                className="field-sizing-content max-w-[75%] min-w-28 bg-transparent text-6xl font-semibold tracking-tight caret-lima outline-none placeholder:text-white/45"
              />
            </div>
            <p id="error-monto" className="mt-2 text-center text-sm font-medium text-lima">
              {intentado && centimos === null
                ? 'Escribe un monto, por ejemplo 12.50.'
                : sinLeer && `No pude leer ${sinLeer}. Complétalo mirando el comprobante.`}
            </p>
          </>
        }
      >
        <div className="space-y-7">
          {!ingreso && <fieldset aria-describedby="error-categoria">
            <legend className="text-lg font-semibold">¿En qué fue?</legend>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {categorias.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={categoria === c.id}
                  onClick={() => setCategoria(c.id)}
                  className="flex min-h-26 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-transparent bg-relieve text-sm font-medium transition-transform active:scale-95 motion-reduce:transition-none"
                  style={categoria === c.id ? { borderColor: c.color, background: `color-mix(in srgb, ${c.color} 12%, var(--hoja))` } : undefined}
                >
                  <Insignia {...c} />
                  <span className="max-w-full truncate px-1">{c.nombre}</span>
                </button>
              ))}
            </div>
            <p id="error-categoria" className="text-sm text-alerta">
              {intentado && !categoria && <span className="mt-2 block">Elige una categoría.</span>}
            </p>
          </fieldset>}

          <label className="block font-semibold">
            {ingreso ? 'Quién te pagó o de qué es' : 'A quién le pagaste'}
            <input
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              autoComplete="off"
              placeholder={ingreso ? 'Sueldo, venta, un amigo… (opcional)' : 'Opcional'}
              className={`${campo} border-transparent`}
            />
          </label>

          <div>
            <label htmlFor="fecha" className="font-semibold">Fecha y hora</label>
            <input
              id="fecha"
              type="datetime-local"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              aria-invalid={intentado && !fecha}
              aria-describedby="error-fecha"
              className={`${campo} ${intentado && !fecha ? 'border-alerta' : 'border-transparent'}`}
            />
            <p id="error-fecha" className="text-sm text-alerta">
              {intentado && !fecha && <span className="mt-2 block">Indica la fecha y la hora.</span>}
            </p>
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button className="min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">{boton}</button>
          </div>
        </div>
      </Pantalla>
      {visor}
    </form>
  )
}

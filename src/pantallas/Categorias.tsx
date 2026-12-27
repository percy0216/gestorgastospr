import { Check, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useCategorias } from '../lib/categorias'
import { type Categoria, MAX_CATEGORIAS, OTROS } from '../lib/gastos'
import { ICONOS, Insignia, Pantalla, Volver, botonRedondo, campo } from './piezas'

const COLORES = [
  ['Naranja', '#f0603a'], ['Mostaza', '#d99a06'], ['Verde', '#12a071'], ['Turquesa', '#0fa3a3'], ['Celeste', '#1f9bd8'], ['Azul', '#4f6ef7'],
  ['Morado', '#8a5cf0'], ['Fucsia', '#c44bd0'], ['Rosado', '#e5508a'], ['Rojo', '#d8434a'], ['Marrón', '#a8714a'], ['Gris', '#7b8496'],
] as const

export function ListaCategorias() {
  const categorias = useCategorias()
  return (
    <Pantalla
      cabecera={
        <div className="flex items-center gap-3">
          <Volver a="#/perfil" />
          <h1 className="text-lg font-semibold">Categorías</h1>
        </div>
      }
    >
      <ul>
        {categorias.map((c) => (
          <li key={c.id}>
            <a href={`#/categorias/${c.id}`} className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 active:bg-relieve">
              <Insignia {...c} />
              <span className="min-w-0 flex-1 truncate font-medium">{c.nombre}</span>
              <ChevronRight aria-hidden size={20} className="shrink-0 text-suave" />
            </a>
          </li>
        ))}
      </ul>
      {categorias.length < MAX_CATEGORIAS && (
        <a href="#/categorias/nueva" className="mt-5 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-relieve font-semibold">
          <Plus aria-hidden size={20} />
          Nueva categoría
        </a>
      )}
    </Pantalla>
  )
}

interface Props {
  /** Sin categoría se crea una nueva. */
  categoria?: Categoria
  cuantosGastos: number
  onGuardar: (v: Omit<Categoria, 'id'>) => void
  onEliminar: () => void
}

export function EditarCategoria({ categoria, cuantosGastos, onGuardar, onEliminar }: Props) {
  const categorias = useCategorias()
  const [nombre, setNombre] = useState(categoria?.nombre ?? '')
  const [color, setColor] = useState<string>(categoria?.color ?? COLORES.find(([, c]) => !categorias.some((x) => x.color === c))?.[1] ?? COLORES[0][1])
  const [icono, setIcono] = useState(categoria?.icono ?? 'compras')
  const [error, setError] = useState('')
  const [borrando, setBorrando] = useState(false)

  function enviar(e: FormEvent) {
    e.preventDefault()
    const limpio = nombre.trim()
    const repetido = categorias.some((c) => c.id !== categoria?.id && c.nombre.toLowerCase() === limpio.toLowerCase())
    if (limpio && !repetido) return onGuardar({ nombre: limpio, color, icono })
    setError(limpio ? 'Ya tienes una categoría con ese nombre.' : 'Escribe un nombre.')
    document.getElementById('nombre')?.focus()
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Pantalla
        cabecera={
          <div className="flex items-center gap-3">
            <Volver a="#/categorias" />
            <h1 className="flex-1 text-lg font-semibold">{categoria ? 'Editar categoría' : 'Nueva categoría'}</h1>
            {categoria && categoria.id !== OTROS && (
              <button type="button" aria-label="Eliminar categoría" onClick={() => setBorrando(true)} className={botonRedondo}><Trash2 size={20} /></button>
            )}
          </div>
        }
      >
        {borrando && (
          <section role="alert" className="mb-7 rounded-2xl bg-relieve p-4">
            <p className="font-semibold">¿Eliminar {categoria?.nombre}?</p>
            <p className="mt-1 text-sm text-suave">
              {cuantosGastos ? `No se borra ningún gasto: ${cuantosGastos === 1 ? 'el que tiene pasa' : `los ${cuantosGastos} que tiene pasan`} a Otros.` : 'No tiene gastos.'}
            </p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" autoFocus onClick={() => setBorrando(false)} className="min-h-12 flex-1 rounded-xl bg-hoja font-semibold">Conservar</button>
              <button type="button" onClick={onEliminar} className="min-h-12 flex-1 rounded-xl bg-hoja font-semibold text-alerta">Eliminar</button>
            </div>
          </section>
        )}
        <div className="flex items-end gap-3">
          <Insignia color={color} icono={icono} />
          <label className="min-w-0 flex-1 font-semibold">
            Nombre
            <input
              id="nombre"
              value={nombre}
              maxLength={20}
              autoComplete="off"
              onChange={(e) => {
                setNombre(e.target.value)
                setError('')
              }}
              aria-invalid={error !== ''}
              aria-describedby="error-nombre"
              className={`${campo} ${error ? 'border-alerta' : 'border-transparent'}`}
            />
          </label>
        </div>
        <p id="error-nombre" role="status" className="mt-2 text-sm text-alerta">{error}</p>

        <fieldset className="mt-5">
          <legend className="font-semibold">Color</legend>
          <div className="mt-3 grid grid-cols-6 gap-2.5">
            {COLORES.map(([nombreColor, c]) => (
              <button key={c} type="button" aria-label={nombreColor} aria-pressed={color === c} onClick={() => setColor(c)} className="grid min-h-12 place-items-center rounded-2xl text-white" style={{ background: c }}>
                {color === c && <Check aria-hidden size={24} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-7">
          <legend className="font-semibold">Ícono</legend>
          <div className="mt-3 grid grid-cols-6 gap-2.5">
            {Object.entries(ICONOS).map(([id, [nombreIcono, Icono]]) => (
              <button
                key={id}
                type="button"
                aria-label={nombreIcono}
                aria-pressed={icono === id}
                onClick={() => setIcono(id)}
                className="grid min-h-12 place-items-center rounded-2xl border-2 border-transparent bg-relieve"
                style={icono === id ? { borderColor: color, color } : undefined}
              >
                <Icono aria-hidden size={22} />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
          <div className="mx-auto max-w-md px-5 pt-3 pb-5">
            <button className="min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">Guardar categoría</button>
          </div>
        </div>
      </Pantalla>
    </form>
  )
}

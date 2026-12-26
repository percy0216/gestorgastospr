import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAlmacen } from './lib/almacen'
import { tomarCompartido } from './lib/compartido'
import { salir, useSesion } from './lib/firebase'
import { type Comprobante, type Gasto, fechaLocal, idComprobante, idGasto, mesDe, sugerirCategoria } from './lib/gastos'
import { leerComprobante } from './lib/ocr'
import { Cargando, Entrada } from './pantallas/Entrada'
import { Formulario } from './pantallas/Formulario'
import { Categoria, Inicio } from './pantallas/Inicio'

interface Aviso {
  texto: string
  deshacer?: () => void
}

// Rutas con hash: el botón "atrás" de Android funciona sin configurar el hosting.
const useRuta = () =>
  useSyncExternalStore(
    (f) => {
      window.addEventListener('hashchange', f)
      return () => window.removeEventListener('hashchange', f)
    },
    () => location.hash.slice(2),
  )

export function App() {
  const usuario = useSesion()
  if (usuario === undefined) return <Cargando texto="Abriendo…" />
  if (!usuario) return <Entrada />
  return <Sesion key={usuario.uid} uid={usuario.uid} correo={usuario.email ?? ''} />
}

function Sesion({ uid, correo }: { uid: string; correo: string }) {
  const almacen = useAlmacen(uid)
  const gastos = almacen.gastos ?? []
  const listo = almacen.gastos !== null
  const [pantalla = '', param = ''] = useRuta().split('/')
  const [mes, setMes] = useState(() => mesDe(fechaLocal()))
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  // Solo en memoria: la imagen del comprobante nunca se guarda.
  const [leido, setLeido] = useState<{ id: string; datos: Comprobante; foto: string } | null>(null)

  useEffect(() => {
    if (leido) return () => URL.revokeObjectURL(leido.foto)
  }, [leido])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 5000)
    return () => clearTimeout(t)
  }, [aviso])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pantalla, param])

  // Reemplaza la entrada para que "atrás" no vuelva a un formulario ya enviado.
  const irAInicio = () => location.replace('#/')

  // Llega aquí una imagen enviada con "Compartir" desde Yape o el banco.
  useEffect(() => {
    if (pantalla !== 'compartido' || !listo) return
    void tomarCompartido().then((imagen) => {
      irAInicio()
      if (imagen) void leerFoto(imagen)
    })
  }, [pantalla, listo])

  /** El cambio se ve al instante; si el servidor lo rechaza, se avisa. */
  const enviar = (cambio: Promise<void>) =>
    void cambio.catch((e: unknown) => {
      console.error(e)
      setAviso({ texto: 'No se pudo guardar el último cambio.' })
    })

  async function leerFoto(archivo: Blob) {
    setLeyendo(true)
    setAviso(null)
    try {
      const datos = await leerComprobante(archivo)
      if (datos) {
        setLeido({ id: idComprobante(datos), datos, foto: URL.createObjectURL(archivo) })
        location.hash = '#/confirmar'
      } else setAviso({ texto: 'No reconocí un pago en esa imagen.' })
    } catch (e) {
      console.error(e)
      setAviso({ texto: 'No se pudo leer la imagen. Prueba otra vez.' })
    } finally {
      setLeyendo(false)
    }
  }

  function guardar(g: Gasto, texto: string) {
    const previo = gastos.find((x) => x.id === g.id)
    enviar(almacen.guardar(g))
    setLeido(null)
    setMes(mesDe(g.fecha))
    setAviso({ texto, deshacer: () => enviar(previo ? almacen.guardar(previo) : almacen.eliminar(g.id)) })
    irAInicio()
  }

  function eliminar(g: Gasto) {
    enviar(almacen.eliminar(g.id))
    setAviso({ texto: 'Gasto eliminado', deshacer: () => enviar(almacen.guardar(g)) })
    irAInicio()
  }

  function contenido() {
    if (pantalla === 'nuevo')
      return (
        <Formulario
          key="nuevo"
          titulo="Nuevo gasto"
          boton="Guardar gasto"
          inicial={{ monto: null, fecha: fechaLocal(), destinatario: '', categoria: null }}
          onGuardar={(v) =>
            guardar({ ...v, id: idGasto('manual', ''), operacion: '', origen: 'manual', creado: Date.now() }, 'Gasto guardado')
          }
        />
      )

    if (pantalla === 'confirmar' && leido) {
      const { id, datos, foto } = leido
      const { origen, operacion } = datos
      return (
        <Formulario
          key={id}
          titulo="Confirmar gasto"
          boton="Guardar gasto"
          detalle={
            origen === 'Otro' ? 'Banco nuevo para mí: revisa los datos' : operacion ? `${origen}, operación ${operacion}` : origen
          }
          foto={foto}
          duplicado={gastos.find((g) => g.id === id)}
          inicial={{ ...datos, categoria: sugerirCategoria(gastos, datos.destinatario) }}
          onGuardar={(v) => guardar({ ...v, id, origen, operacion, creado: Date.now() }, 'Gasto guardado')}
        />
      )
    }

    const editado = pantalla === 'editar' ? gastos.find((g) => g.id === param) : undefined
    if (editado)
      return (
        <Formulario
          key={editado.id}
          titulo="Editar gasto"
          boton="Guardar cambios"
          inicial={editado}
          onGuardar={(v) => guardar({ ...editado, ...v }, 'Cambios guardados')}
          onEliminar={() => eliminar(editado)}
        />
      )

    if (pantalla === 'categoria') return <Categoria gastos={gastos} mes={mes} id={param} />
    return <Inicio gastos={gastos} mes={mes} setMes={setMes} onFoto={leerFoto} correo={correo} onSalir={() => void salir()} />
  }

  if (almacen.error)
    return (
      <main className="grid min-h-dvh place-content-center gap-4 bg-marca px-6 text-center text-white">
        <h1 className="text-2xl font-semibold">No se pudieron cargar tus gastos</h1>
        <button className="min-h-14 rounded-2xl bg-lima font-semibold text-noche" onClick={() => location.reload()}>Reintentar</button>
      </main>
    )
  if (!listo) return <Cargando texto="Cargando tus gastos…" />

  return (
    <>
      {contenido()}
      {leyendo && <Cargando texto="Leyendo comprobante…" />}
      <div role="status" className="fixed inset-x-0 bottom-24 z-10 mx-auto max-w-md px-5">
        {aviso && (
          <div className="flex min-h-14 items-center justify-between rounded-2xl bg-noche py-1 pr-1 pl-4 text-white shadow-xl ring-1 ring-white/15">
            {aviso.texto}
            {aviso.deshacer && (
              <button
                className="min-h-12 px-4 font-semibold text-lima"
                onClick={() => {
                  aviso.deshacer?.()
                  setAviso(null)
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>
    </>
  )
}

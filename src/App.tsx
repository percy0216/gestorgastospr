import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAlmacen, usePendientes } from './lib/almacen'
import { useBloqueo } from './lib/bloqueo'
import { tomarCompartido } from './lib/compartido'
import { salir, useSesion } from './lib/firebase'
import { type Comprobante, type Gasto, type Pendiente, fechaLocal, idComprobante, idGasto, mesDe, sugerirCategoria } from './lib/gastos'
import { leerComprobante } from './lib/ocr'
import { Bloqueo } from './pantallas/Bloqueo'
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
  return <Protegida key={usuario.uid} uid={usuario.uid} correo={usuario.email ?? ''} nombre={usuario.displayName ?? ''} />
}

interface Cuenta {
  uid: string
  correo: string
  nombre: string
}

/** La sesión sigue montada mientras está bloqueada: no se pierde un gasto a medio escribir. */
function Protegida({ uid, correo, nombre }: Cuenta) {
  const bloqueo = useBloqueo(uid, correo)
  const cerrar = () => {
    // Primero la sesión: si fallara, la app debe seguir bloqueada.
    void salir().then(bloqueo.quitar)
  }
  return (
    <>
      {bloqueo.bloqueado && <Bloqueo onAbrir={bloqueo.abrir} onSalir={cerrar} />}
      <div hidden={bloqueo.bloqueado}>
        <Sesion uid={uid} correo={correo} nombre={nombre} bloqueo={bloqueo} onSalir={cerrar} />
      </div>
    </>
  )
}

function Sesion({ uid, correo, nombre, bloqueo, onSalir }: Cuenta & { bloqueo: ReturnType<typeof useBloqueo>; onSalir: () => void }) {
  const almacen = useAlmacen(uid)
  const buzon = usePendientes(correo)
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

  async function alternarBloqueo() {
    const activar = !bloqueo.activo
    try {
      await bloqueo.alternar()
      setAviso({ texto: activar ? 'Bloqueo con huella activado' : 'Bloqueo con huella desactivado' })
    } catch (e) {
      console.error(e)
      setAviso({ texto: 'No se pudo comprobar tu huella. No cambié nada.' })
    }
  }

  // Lo que ya se registró compartiendo el comprobante no se vuelve a pedir.
  const pendientes = buzon.pendientes.filter((p) => !gastos.some((g) => g.id === p.id))

  function guardar(g: Gasto, texto: string, pendiente?: Pendiente) {
    const previo = gastos.find((x) => x.id === g.id)
    enviar(almacen.guardar(g))
    if (pendiente) enviar(buzon.descartar(pendiente.id))
    setLeido(null)
    setMes(mesDe(g.fecha))
    setAviso({
      texto,
      deshacer: () => {
        enviar(previo ? almacen.guardar(previo) : almacen.eliminar(g.id))
        if (pendiente) enviar(buzon.devolver(pendiente))
      },
    })
    irAInicio()
  }

  function descartar(p: Pendiente) {
    enviar(buzon.descartar(p.id))
    setAviso({ texto: 'Pago descartado', deshacer: () => enviar(buzon.devolver(p)) })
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

    const pendiente = pantalla === 'pago' ? pendientes.find((p) => p.id === param) : undefined
    if (pendiente) {
      const { id, nota, ...datos } = pendiente
      return (
        <Formulario
          key={id}
          titulo="Confirmar pago"
          boton="Guardar gasto"
          detalle={nota ? `${nota}: escribe cuánto fue en soles` : `Del correo de ${datos.origen}`}
          inicial={{ ...datos, monto: datos.monto || null, categoria: sugerirCategoria(gastos, datos.destinatario) }}
          onGuardar={(v) => guardar({ ...datos, ...v, id, creado: Date.now() }, 'Gasto guardado', pendiente)}
          onEliminar={() => descartar(pendiente)}
          textoEliminar="No es un gasto, descartar"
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
    return <Inicio gastos={gastos} mes={mes} setMes={setMes} onFoto={leerFoto} correo={correo} onSalir={onSalir} bloqueo={bloqueo} onBloqueo={alternarBloqueo} pendientes={pendientes} nombre={nombre} />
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

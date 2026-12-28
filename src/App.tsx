import { useEffect, useState, useSyncExternalStore } from 'react'
import { useAlmacen, useMisCategorias, usePendientes, useReto } from './lib/almacen'
import { SinPermiso, useAvisos } from './lib/avisos'
import { useBloqueo } from './lib/bloqueo'
import { Categorias } from './lib/categorias'
import { aCsv, descargar } from './lib/csv'
import { salir, useSesion } from './lib/firebase'
import {
  CATEGORIAS, type Categoria as TipoCategoria, type Comprobante, type Gasto, type Pendiente, categoriaPorId, conciliar, esAviso, fechaLocal, idComprobante, idGasto, mesDe, sugerirCategoria,
} from './lib/gastos'
import { type Reto, alternarSemana } from './lib/reto'
import { tomarCompartido } from './lib/tomarCompartido'
import { esApp, useBancos } from './lib/nativo'
import { leerComprobante } from './lib/ocr'
import { PantallaAvisos } from './pantallas/Avisos'
import { Bloqueo } from './pantallas/Bloqueo'
import { EditarCategoria, ListaCategorias } from './pantallas/Categorias'
import { Cargando, Entrada } from './pantallas/Entrada'
import { Formulario } from './pantallas/Formulario'
import { Categoria, Inicio } from './pantallas/Inicio'
import { Perfil } from './pantallas/Perfil'
import { AjustesReto, PantallaReto } from './pantallas/Reto'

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
  return <Protegida key={usuario.uid} uid={usuario.uid} correo={usuario.email ?? ''} nombre={usuario.displayName ?? ''} foto={usuario.photoURL ?? ''} />
}

interface Cuenta {
  uid: string
  correo: string
  nombre: string
  foto: string
}

/** La sesión sigue montada mientras está bloqueada: no se pierde un gasto a medio escribir. */
function Protegida({ uid, correo, nombre, foto }: Cuenta) {
  const bloqueo = useBloqueo(uid, correo)
  const avisos = useAvisos(uid, correo)
  const cerrar = () => {
    // Primero la sesión: si fallara, la app debe seguir bloqueada.
    // Los avisos se quitan antes, mientras hay permiso para hacerlo; sin conexión no se espera más de 2 s.
    const quitados = avisos.quitar().catch((e) => console.error(e))
    void Promise.race([quitados, new Promise((r) => setTimeout(r, 2000))]).then(salir).then(bloqueo.quitar)
  }
  return (
    <>
      {bloqueo.bloqueado && <Bloqueo onAbrir={bloqueo.abrir} onSalir={cerrar} />}
      <div hidden={bloqueo.bloqueado}>
        <Sesion uid={uid} correo={correo} nombre={nombre} foto={foto} bloqueo={bloqueo} avisos={avisos} onSalir={cerrar} />
      </div>
    </>
  )
}

interface PropsSesion extends Cuenta {
  bloqueo: ReturnType<typeof useBloqueo>
  avisos: ReturnType<typeof useAvisos>
  onSalir: () => void
}

function Sesion({ uid, correo, nombre, foto: fotoCuenta, bloqueo, avisos, onSalir }: PropsSesion) {
  const almacen = useAlmacen(uid)
  const buzon = usePendientes(correo)
  const { categorias: misCategorias, guardarCategorias } = useMisCategorias(uid)
  const categorias = misCategorias ?? CATEGORIAS
  const { reto: miReto, cambiarReto: guardarReto } = useReto(uid)
  const reto = miReto ?? null
  const bancos = useBancos()
  const gastos = almacen.gastos ?? []
  const listo = almacen.gastos !== null && misCategorias !== null && miReto !== undefined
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
      else setAviso({ texto: 'No se pudo abrir la imagen compartida.' })
    })
  }, [pantalla, listo])

  /** El cambio se ve al instante; si el servidor lo rechaza, se avisa. */
  const enviar = (cambio: Promise<void>) =>
    void cambio.catch((e: unknown) => {
      console.error(e)
      setAviso({ texto: 'No se pudo guardar el último cambio.' })
    })

  const cambiarReto = (r: Reto | null) => enviar(guardarReto(r))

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
  const { visibles: pendientes, sobran, completar, nombrados } = conciliar(buzon.pendientes, gastos)

  // Y se borra del buzón, para que los recordatorios no lo cuenten.
  const sobrantes = listo ? sobran.join() : ''
  useEffect(() => {
    if (!sobrantes) return
    for (const g of completar) enviar(almacen.guardar(g))
    for (const p of nombrados) enviar(buzon.devolver(p))
    for (const id of sobrantes.split(',')) enviar(buzon.descartar(id))
  }, [sobrantes])

  async function alternarAvisos() {
    const activar = !avisos.activo
    try {
      await avisos.alternar()
      setAviso({ texto: activar ? 'Recordatorios activados' : 'Recordatorios desactivados' })
    } catch (e) {
      console.error(e)
      setAviso({
        texto: e instanceof SinPermiso
          ? 'Android no dio permiso. Actívalo en los ajustes de notificaciones de la app.'
          : 'No se pudo cambiar. Revisa tu conexión y prueba otra vez.',
      })
    }
  }

  function guardar(g: Gasto, texto: string) {
    const pendiente = buzon.pendientes.find((p) => p.id === g.id)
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

  /** Si la categoría sugerida ya no existe, se deja sin elegir. */
  function sugerir(destinatario: string) {
    const id = sugerirCategoria(gastos, destinatario)
    return categorias.some((c) => c.id === id) ? id : null
  }

  function cambiarCategorias(lista: TipoCategoria[], texto: string) {
    enviar(guardarCategorias(lista))
    setAviso({ texto, deshacer: () => enviar(guardarCategorias(categorias)) })
    location.replace('#/categorias')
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
          inicial={{ ...datos, categoria: sugerir(datos.destinatario) }}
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
          detalle={nota ? `${nota}: escribe cuánto fue en soles` : `${esAviso(id) ? 'Del aviso' : 'Del correo'} de ${datos.origen}`}
          inicial={{ ...datos, monto: datos.monto || null, categoria: sugerir(datos.destinatario) }}
          onGuardar={(v) => guardar({ ...datos, ...v, id, creado: Date.now() }, 'Gasto guardado')}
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
          inicial={{ ...editado, categoria: categoriaPorId(categorias, editado.categoria).id }}
          onGuardar={(v) => guardar({ ...editado, ...v }, 'Cambios guardados')}
          onEliminar={() => eliminar(editado)}
        />
      )

    if (pantalla === 'reto' && reto && param !== 'ajustes')
      return <PantallaReto reto={reto} onSemana={(n) => cambiarReto(alternarSemana(reto, n))} />
    if (pantalla === 'reto')
      return (
        <AjustesReto
          reto={reto}
          onGuardar={(r) => {
            cambiarReto(r)
            location.replace('#/reto')
          }}
          onQuitar={() => {
            cambiarReto(null)
            setAviso({ texto: 'Reto quitado', deshacer: () => cambiarReto(reto) })
            location.replace('#/perfil')
          }}
        />
      )

    if (pantalla === 'avisos' && bancos)
      return <PantallaAvisos estado={bancos} onCopiado={() => setAviso({ texto: 'Registro copiado' })} />

    if (pantalla === 'perfil')
      return (
        <Perfil
          nombre={nombre}
          correo={correo}
          foto={fotoCuenta}
          cuantosGastos={gastos.length}
          conReto={reto !== null}
          bloqueo={bloqueo}
          onBloqueo={alternarBloqueo}
          avisos={avisos}
          onAvisos={alternarAvisos}
          bancos={bancos}
          onDescargar={() =>
            void descargar(`mis-gastos-${fechaLocal().slice(0, 10)}.csv`, aCsv(gastos, categorias)).then(
              () => esApp && setAviso({ texto: 'Guardado en la carpeta Descargas' }),
              (e) => {
                console.error(e)
                setAviso({ texto: 'No se pudo guardar el archivo.' })
              },
            )
          }
          onSalir={onSalir}
        />
      )

    const categoria = pantalla === 'categorias' ? categorias.find((c) => c.id === param) : undefined
    if (categoria || (pantalla === 'categorias' && param === 'nueva'))
      return (
        <EditarCategoria
          key={param}
          categoria={categoria}
          cuantosGastos={gastos.filter((g) => g.categoria === param).length}
          onGuardar={(v) =>
            categoria
              ? cambiarCategorias(categorias.map((c) => (c === categoria ? { ...v, id: c.id } : c)), 'Categoría guardada')
              : cambiarCategorias([...categorias, { ...v, id: crypto.randomUUID() }], 'Categoría creada')
          }
          onEliminar={() => cambiarCategorias(categorias.filter((c) => c !== categoria), 'Categoría eliminada')}
        />
      )
    if (pantalla === 'categorias') return <ListaCategorias />

    if (pantalla === 'categoria') return <Categoria gastos={gastos} mes={mes} id={param} />
    return <Inicio gastos={gastos} mes={mes} setMes={setMes} onFoto={leerFoto} pendientes={pendientes} nombre={nombre || correo} foto={fotoCuenta} reto={reto} faltaPermiso={bancos !== null && !(bancos.permiso && bancos.libre)} />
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
    <Categorias value={categorias}>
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
    </Categorias>
  )
}

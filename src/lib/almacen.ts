import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { db } from './firebase'
import { CATEGORIAS, type Categoria, type Gasto, type Pendiente } from './gastos'

const coleccion = (uid: string) => collection(db, 'usuarios', uid, 'gastos')
const buzon = (correo: string) => collection(db, 'correos', correo.toLowerCase(), 'pagos')

const telefono = (correo: string, id: string) => doc(db, 'correos', correo.toLowerCase(), 'telefonos', id)

export const guardarTelefono = (correo: string, id: string, token: string, hora: number) =>
  setDoc(telefono(correo, id), { token, hora })
export const quitarTelefono = (correo: string, id: string) => deleteDoc(telefono(correo, id))

/** Gastos de la persona, al día en todos sus dispositivos. gastos es null hasta la primera carga. */
export function useAlmacen(uid: string) {
  const [gastos, setGastos] = useState<Gasto[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(
    () =>
      onSnapshot(
        coleccion(uid),
        (s) => setGastos(s.docs.map((d) => ({ ...(d.data() as Omit<Gasto, 'id'>), id: d.id }))),
        (e) => {
          console.error(e)
          setError(true)
        },
      ),
    [uid],
  )

  // Sin conexión estas promesas quedan pendientes, pero el cambio ya se ve y se envía al volver la red.
  const acciones = useMemo(
    () => ({
      guardar: ({ id, ...datos }: Gasto) => setDoc(doc(coleccion(uid), id), datos),
      eliminar: (id: string) => deleteDoc(doc(coleccion(uid), id)),
    }),
    [uid],
  )
  return { gastos, error, ...acciones }
}

/** Categorías de la persona. null hasta la primera carga; las de partida si nunca las cambió. */
export function useMisCategorias(uid: string) {
  const [categorias, setCategorias] = useState<Categoria[] | null>(null)
  const ajustes = useMemo(() => doc(db, 'usuarios', uid, 'ajustes', 'app'), [uid])

  useEffect(
    () =>
      onSnapshot(
        ajustes,
        (d) => setCategorias((d.data()?.categorias as Categoria[] | undefined) ?? CATEGORIAS),
        (e) => {
          console.error(e)
          setCategorias((previas) => previas ?? CATEGORIAS)
        },
      ),
    [ajustes],
  )
  return { categorias, guardarCategorias: (lista: Categoria[]) => setDoc(ajustes, { categorias: lista }) }
}

/** Pagos que llegaron por correo y esperan confirmación. Si falla, la app sigue funcionando sin ellos. */
export function usePendientes(correo: string) {
  const [pendientes, setPendientes] = useState<Pendiente[]>([])

  useEffect(() => {
    if (!correo) return
    return onSnapshot(
      buzon(correo),
      (s) => setPendientes(s.docs.map((d) => ({ ...(d.data() as Omit<Pendiente, 'id'>), id: d.id }))),
      (e) => console.error(e),
    )
  }, [correo])

  const acciones = useMemo(
    () => ({
      devolver: ({ id, ...datos }: Pendiente) => setDoc(doc(buzon(correo), id), datos),
      descartar: (id: string) => deleteDoc(doc(buzon(correo), id)),
    }),
    [correo],
  )
  return { pendientes, ...acciones }
}

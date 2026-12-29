import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { db } from './firebase'
import { CATEGORIAS, type Categoria, type Gasto, type Ingreso, type Pendiente } from './gastos'
import { type Reto, olvidarRetoDelTelefono, retoDelTelefono } from './reto'
import type { Saldo } from './saldo'

const buzon = (correo: string) => collection(db, 'correos', correo.toLowerCase(), 'pagos')

const telefono = (correo: string, id: string) => doc(db, 'correos', correo.toLowerCase(), 'telefonos', id)

export const guardarTelefono = (correo: string, id: string, token: string, hora: number) =>
  setDoc(telefono(correo, id), { token, hora })
export const quitarTelefono = (correo: string, id: string) => deleteDoc(telefono(correo, id))

/** Movimientos de la persona, al día en todos sus dispositivos. lista es null hasta la primera carga. */
function useMovimientos<T extends Ingreso>(uid: string, nombre: 'gastos' | 'ingresos') {
  const [lista, setLista] = useState<T[] | null>(null)
  const [error, setError] = useState(false)

  const coleccion = useMemo(() => collection(db, 'usuarios', uid, nombre), [uid, nombre])

  useEffect(
    () =>
      onSnapshot(
        coleccion,
        (s) => setLista(s.docs.map((d) => ({ ...d.data(), id: d.id }) as T)),
        (e) => {
          console.error(e)
          setError(true)
        },
      ),
    [coleccion],
  )

  // Sin conexión estas promesas quedan pendientes, pero el cambio ya se ve y se envía al volver la red.
  const acciones = useMemo(
    () => ({
      guardar: ({ id, ...datos }: T) => setDoc(doc(coleccion, id), datos),
      eliminar: (id: string) => deleteDoc(doc(coleccion, id)),
    }),
    [coleccion],
  )
  return { lista, error, ...acciones }
}

export const useGastos = (uid: string) => useMovimientos<Gasto>(uid, 'gastos')
export const useIngresos = (uid: string) => useMovimientos<Ingreso>(uid, 'ingresos')

/** undefined hasta la primera carga; null si nunca se anotó. */
export function useSaldo(uid: string) {
  const [saldo, setSaldo] = useState<Saldo | null | undefined>(undefined)
  const ajuste = useMemo(() => doc(db, 'usuarios', uid, 'ajustes', 'saldo'), [uid])
  useEffect(
    () =>
      onSnapshot(
        ajuste,
        (d) => setSaldo((d.data() as Saldo | undefined) ?? null),
        (e) => {
          console.error(e)
          setSaldo((previo) => previo ?? null)
        },
      ),
    [ajuste],
  )
  return { saldo, guardarSaldo: (s: Saldo | null) => (s ? setDoc(ajuste, s) : deleteDoc(ajuste)) }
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

const docReto = (uid: string) => doc(db, 'usuarios', uid, 'ajustes', 'reto')

/** Sigue el reto de la cuenta. Si en el teléfono quedó uno de la versión anterior, lo sube una vez. */
export function escucharReto(uid: string, alCambiar: (r: Reto | null) => void) {
  let subido = false
  return onSnapshot(
    docReto(uid),
    { includeMetadataChanges: true },
    (d) => {
      const { fromCache, hasPendingWrites } = d.metadata
      if (d.exists()) {
        // La copia del teléfono se borra solo cuando el servidor ya tiene el reto.
        if (!fromCache && !hasPendingWrites) olvidarRetoDelTelefono(uid)
        return alCambiar(d.data() as Reto)
      }
      const local = retoDelTelefono(uid)
      alCambiar(local)
      // Sin conexión no se sabe si la cuenta ya tiene un reto: se espera al servidor para no pisarlo.
      if (local && !fromCache && !subido) {
        subido = true
        setDoc(docReto(uid), local).catch((e) => console.error(e))
      }
    },
    (e) => {
      console.error(e)
      alCambiar(retoDelTelefono(uid))
    },
  )
}

/** undefined hasta la primera carga; null si el reto no está activo. */
export function useReto(uid: string) {
  const [reto, setReto] = useState<Reto | null | undefined>(undefined)
  useEffect(() => escucharReto(uid, setReto), [uid])
  return {
    reto,
    cambiarReto(nuevo: Reto | null) {
      if (nuevo) return setDoc(docReto(uid), nuevo)
      olvidarRetoDelTelefono(uid)
      return deleteDoc(docReto(uid))
    },
  }
}

/** Movimientos detectados que esperan confirmación. Si falla, la app sigue funcionando sin ellos. */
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

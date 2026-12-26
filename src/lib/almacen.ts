import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { db } from './firebase'
import type { Gasto } from './gastos'

const coleccion = (uid: string) => collection(db, 'usuarios', uid, 'gastos')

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

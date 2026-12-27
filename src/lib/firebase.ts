import { initializeApp } from 'firebase/app'
import { type User, GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { useEffect, useState } from 'react'

// Estos valores identifican el proyecto y son públicos por diseño: van en toda app web de Firebase.
// Lo que protege los datos son el inicio de sesión y firestore.rules.
const app = initializeApp({
  projectId: 'mis-gastos-percy',
  appId: '1:995045263792:web:692799b38b83c611156e75',
  apiKey: 'AIzaSyCkHvb3Q5P8OvK35o1KOnjBWNRWL4lPWbc',
  authDomain: 'mis-gastos-percy.firebaseapp.com',
  messagingSenderId: '995045263792',
})

const auth = getAuth(app)
auth.languageCode = 'es'

/** Guarda una copia en el teléfono: la app abre y registra gastos sin conexión. */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

export const entrar = () => signInWithPopup(auth, new GoogleAuthProvider())
export const salir = () => signOut(auth)

// Se carga solo si se usan los avisos.
const mensajeria = async () => {
  const m = await import('firebase/messaging')
  return { ...m, canal: m.getMessaging(app) }
}

/** Dirección a la que se le envían avisos a este teléfono. */
export async function obtenerToken() {
  const { getToken, canal } = await mensajeria()
  return getToken(canal, { serviceWorkerRegistration: await navigator.serviceWorker.ready })
}

export async function olvidarToken() {
  const { deleteToken, canal } = await mensajeria()
  await deleteToken(canal)
}

/** undefined mientras se comprueba, null si no hay sesión. */
export function useSesion() {
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  useEffect(() => onAuthStateChanged(auth, setUsuario), [])
  return usuario
}

import { LoaderCircle, ScanLine } from 'lucide-react'
import { useState } from 'react'
import { entrar } from '../lib/firebase'
import { esApp } from '../lib/nativo'

export function Cargando({ texto }: { texto: string }) {
  return (
    <div role="status" className="fixed inset-0 z-20 grid place-content-center justify-items-center gap-4 bg-marca text-white">
      <LoaderCircle aria-hidden size={44} className="animate-spin text-lima" />
      <p className="text-xl font-semibold">{texto}</p>
    </div>
  )
}

export function Entrada() {
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)

  async function iniciar() {
    setError('')
    setEntrando(true)
    try {
      await entrar()
    } catch (e) {
      const codigo = (e as { code?: string }).code ?? ''
      if (!/popup-closed|cancelled-popup/.test(codigo)) {
        console.error(e)
        setError(
          codigo === 'auth/network-request-failed'
            ? 'No hay conexión. Revisa tu internet y prueba otra vez.'
            : esApp
              ? 'No se pudo entrar. Revisa tu conexión y prueba otra vez.'
              : 'No se pudo entrar. Permite las ventanas emergentes y prueba otra vez.',
        )
      }
    } finally {
      setEntrando(false)
    }
  }

  return (
    <main className="min-h-dvh bg-marca text-white">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-6 pt-10 pb-10">
        <ScanLine aria-hidden size={56} className="text-lima" />
        <h1 className="mt-6 text-5xl leading-[1.05] font-semibold tracking-tight">Mira en qué se va tu plata</h1>
        <p className="mt-4 text-lg text-white/85">
          Comparte el comprobante de Yape, BBVA o Interbank y el gasto queda registrado. Solo tú puedes ver tus gastos.
        </p>
        <button
          onClick={iniciar}
          disabled={entrando}
          className="mt-10 min-h-14 rounded-2xl bg-lima text-lg font-semibold text-noche focus-visible:outline-white active:brightness-95 disabled:opacity-60"
        >
          {entrando ? 'Entrando…' : 'Entrar con Google'}
        </button>
        <p role="alert" className="mt-3 min-h-12 text-lima">{error}</p>
      </div>
    </main>
  )
}

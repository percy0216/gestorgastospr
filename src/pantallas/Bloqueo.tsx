import { Fingerprint } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export function Bloqueo({ onAbrir, onSalir }: { onAbrir: () => Promise<void>; onSalir: () => void }) {
  const [pidiendo, setPidiendo] = useState(false)
  const [fallo, setFallo] = useState(false)
  const pedido = useRef(false)

  async function pedir() {
    setPidiendo(true)
    setFallo(false)
    try {
      await onAbrir()
    } catch {
      setFallo(true)
      setPidiendo(false)
    }
  }

  // Pide la huella nada más abrir; si se cancela, queda el botón.
  useEffect(() => {
    if (pedido.current) return
    pedido.current = true
    void pedir()
  })

  return (
    <main className="fixed inset-0 z-40 overflow-auto bg-marca text-white">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 py-10 text-center">
        <Fingerprint aria-hidden size={88} strokeWidth={1.4} className="text-lima" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Mis gastos está bloqueada</h1>
        <p role="status" className="mt-3 min-h-6 text-white/85">
          {fallo ? 'No se pudo comprobar. Prueba otra vez.' : 'Usa tu huella para entrar.'}
        </p>
        <button
          onClick={pedir}
          disabled={pidiendo}
          className="mt-8 min-h-14 w-full rounded-2xl bg-lima text-lg font-semibold text-noche focus-visible:outline-white active:brightness-95 disabled:opacity-60"
        >
          Desbloquear
        </button>
        <button onClick={onSalir} className="mt-3 min-h-12 px-4 font-medium text-white/85 focus-visible:outline-white">
          Entrar de nuevo con Google
        </button>
      </div>
    </main>
  )
}

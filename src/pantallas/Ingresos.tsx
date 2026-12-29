import { Plus } from 'lucide-react'
import { type Ingreso, agruparPorDia, delMes, soles, sumar } from '../lib/gastos'
import { IconoIngreso, Pantalla, Volver, nombreDia, nombreMes, nombreOrigen } from './piezas'

export function ListaIngresos({ ingresos, mes }: { ingresos: Ingreso[]; mes: string }) {
  const suyos = delMes(ingresos, mes)
  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/" />
            <h1 className="text-lg font-semibold">Ingresos</h1>
          </div>
          <p className="mt-6 text-5xl font-semibold tracking-tight">{soles(sumar(suyos))}</p>
          <p className="mt-2 text-white/80">Recibiste en {nombreMes(mes)}</p>
        </>
      }
    >
      <div className="-mt-5">
        {suyos.length === 0 && <p className="mt-5 text-suave">Aún no hay ingresos este mes. Anota tu sueldo, un pago o lo que te devolvieron.</p>}
        {agruparPorDia(suyos).map(({ dia, lista }) => (
          <section key={dia} className="mt-5">
            <h2 className="flex justify-between text-sm text-suave">
              <span className="first-letter:uppercase">{nombreDia(dia)}</span>
              <span>{soles(sumar(lista))}</span>
            </h2>
            <ul className="mt-1">
              {lista.map((i) => (
                <li key={i.id}>
                  <a href={`#/ingreso/${i.id}`} className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 active:bg-relieve">
                    <IconoIngreso />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{i.destinatario || 'Ingreso'}</span>
                      <span className="block text-sm text-suave">{i.fecha.slice(11)}{nombreOrigen(i.origen)}</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap">{soles(i.monto)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 bg-hoja">
        <div className="mx-auto max-w-md px-5 pt-3 pb-5">
          <a href="#/nuevo/ingreso" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lima text-lg font-semibold text-noche active:brightness-95">
            <Plus aria-hidden size={20} />
            Añadir ingreso
          </a>
        </div>
      </div>
    </Pantalla>
  )
}

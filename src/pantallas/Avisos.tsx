import { Check, ChevronRight, Copy } from 'lucide-react'
import { soles } from '../lib/gastos'
import { type AvisoDetectado, type EstadoBancos, pedir } from '../lib/nativo'
import { Pantalla, Volver } from './piezas'

const TITULOS = { PAGO: 'Pagaste', RECIBIDO: 'Recibiste', DESCONOCIDO: 'No lo entendí:' }

function Paso({ titulo, detalle, listo, abrir }: { titulo: string; detalle: string; listo?: boolean; abrir: string }) {
  return (
    <button onClick={() => void pedir('abrir', { cual: abrir })} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-suave">{detalle}</span>
      </span>
      {listo ? <Check aria-label="Listo" size={22} className="shrink-0 text-enlace" /> : <ChevronRight aria-hidden size={20} className="shrink-0 text-suave" />}
    </button>
  )
}

const enTexto = (r: AvisoDetectado) => `${r.fecha} ${r.origen} ${r.tipo} ${soles(r.monto)} ${r.persona || r.texto}`

export function PantallaAvisos({ estado, onCopiado }: { estado: EstadoBancos; onCopiado: () => void }) {
  const { permiso, libre, conectada, xiaomi, capturas, registro } = estado
  return (
    <Pantalla
      cabecera={
        <>
          <div className="flex items-center gap-3">
            <Volver a="#/perfil" />
            <h1 className="text-lg font-semibold">Avisos de tus bancos</h1>
          </div>
          <p className="mt-5 text-white/85">
            {!permiso ? 'Falta el permiso para leer notificaciones.' : conectada ? 'Escuchando a Yape, BBVA, BCP e Interbank.' : 'Conectando con Android…'}
          </p>
        </>
      }
    >
      <h2 className="text-lg font-semibold tracking-tight">Preparación</h2>
      <div className="mt-3 divide-y divide-linea rounded-2xl bg-relieve">
        <Paso titulo="Leer notificaciones" detalle="Solo mira las de tus bancos." listo={permiso} abrir="notificaciones" />
        <Paso titulo="Funcionar en segundo plano" detalle="Quita el ahorro de batería a la app." listo={libre} abrir="bateria" />
        <Paso titulo="Capturas de Yape" detalle="Yape no avisa cuando pagas: toma captura y la app te la pide. Elige “Permitir todo”." listo={capturas} abrir="capturas" />
        {xiaomi && <Paso titulo="Inicio automático" detalle="Actívalo. Xiaomi no deja comprobarlo desde aquí." abrir="inicio" />}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Detectado</h2>
        {registro.length > 0 && (
          <button
            onClick={() => void pedir('copiar', { texto: registro.map(enTexto).join('\n') }).then(onCopiado)}
            className="flex min-h-12 items-center gap-2 font-semibold text-enlace"
          >
            <Copy aria-hidden size={18} />
            Copiar
          </button>
        )}
      </div>
      {registro.length === 0 && <p className="mt-2 text-suave">Aún no hay nada. Haz un pago y aparecerá aquí.</p>}
      <ul className="divide-y divide-linea">
        {registro.slice(0, 100).map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block font-medium">{r.persona || r.texto || r.origen}</span>
              <span className="block text-sm text-suave">
                {r.origen}, {r.fecha.replace('T', ' ')}{r.tipo !== 'DESCONOCIDO' && !r.enviado && ' · Pendiente de enviar'}
              </span>
            </span>
            <span className="text-right whitespace-nowrap">
              <span className="block text-sm text-suave">{TITULOS[r.tipo]}</span>
              <span className="block font-semibold">{soles(r.monto)}</span>
            </span>
          </li>
        ))}
      </ul>
    </Pantalla>
  )
}

import { type Categoria, type Gasto, type Ingreso, categoriaPorId, montoEditable } from './gastos'
import { esApp, pedir } from './nativo'

/** Entre comillas; el apóstrofo evita que Excel tome un nombre como "=..." por una fórmula. */
const celda = (t: string) => `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`

export function aCsv(gastos: Gasto[], ingresos: Ingreso[], categorias: Categoria[]) {
  const filas = ([...gastos, ...ingresos] as (Gasto | Ingreso)[])
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((g) =>
      [
        g.fecha.slice(0, 10),
        g.fecha.slice(11),
        'categoria' in g ? 'Gasto' : 'Ingreso',
        montoEditable(g.monto),
        celda(g.destinatario),
        'categoria' in g ? celda(categoriaPorId(categorias, g.categoria).nombre) : '',
        g.origen === 'manual' ? 'A mano' : g.origen,
        celda(g.operacion),
      ].join(','),
    )
  // La marca inicial (BOM) hace que Excel muestre bien las tildes.
  return `\uFEFF${['Fecha,Hora,Tipo,Monto (S/),Persona,Categoría,Origen,Operación', ...filas].join('\r\n')}\r\n`
}

/** En la app queda en la carpeta Descargas; en la web lo guarda el navegador. */
export async function descargar(nombre: string, texto: string) {
  if (esApp) return pedir('guardar', { nombre, texto })
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

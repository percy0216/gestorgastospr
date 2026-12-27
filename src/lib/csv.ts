import { type Categoria, type Gasto, categoriaPorId, montoEditable } from './gastos'

/** Entre comillas; el apóstrofo evita que Excel tome un nombre como "=..." por una fórmula. */
const celda = (t: string) => `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"`

export function aCsv(gastos: Gasto[], categorias: Categoria[]) {
  const filas = [...gastos]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((g) =>
      [
        g.fecha.slice(0, 10),
        g.fecha.slice(11),
        montoEditable(g.monto),
        celda(g.destinatario),
        celda(categoriaPorId(categorias, g.categoria).nombre),
        g.origen === 'manual' ? 'A mano' : g.origen,
        celda(g.operacion),
      ].join(','),
    )
  // La marca inicial (BOM) hace que Excel muestre bien las tildes.
  return `\uFEFF${['Fecha,Hora,Monto (S/),A quién,Categoría,Origen,Operación', ...filas].join('\r\n')}\r\n`
}

export function descargar(nombre: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

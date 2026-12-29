export type Origen = 'Yape' | 'BCP' | 'BBVA' | 'Interbank' | 'Otro' | 'manual'

export interface Gasto {
  id: string
  /** Fecha y hora local, "AAAA-MM-DDTHH:mm". */
  fecha: string
  /** En céntimos enteros: S/ 12.50 es 1250. */
  monto: number
  destinatario: string
  categoria: string
  operacion: string
  origen: Origen
  /** Instante de registro, en milisegundos. */
  creado: number
}

/** Dinero que entró. destinatario es quien lo envió, o de qué es. */
export type Ingreso = Omit<Gasto, 'categoria'>

/** Lo que se lee de un comprobante; monto y fecha pueden faltar. */
export interface Comprobante {
  monto: number | null
  fecha: string | null
  destinatario: string
  operacion: string
  origen: Origen
}

/** Movimiento detectado en el correo o en un aviso, sin confirmar. monto es 0 si vino en otra moneda. */
export interface Pendiente extends Omit<Gasto, 'categoria' | 'creado'> {
  nota: string
  /** Solo la app de Android detecta ingresos; sin tipo es un pago. */
  tipo?: 'ingreso'
}

export interface Categoria {
  id: string
  nombre: string
  color: string
  /** Clave de ICONOS, en piezas.tsx. */
  icono: string
}

/** Recibe los gastos cuya categoría se eliminó; por eso no se puede borrar. */
export const OTROS = 'otros'
export const MAX_CATEGORIAS = 30

/** Las de partida, hasta que la persona las cambie. */
export const CATEGORIAS: Categoria[] = [
  { id: 'comida', nombre: 'Comida', color: '#f0603a', icono: 'comida' },
  { id: 'transporte', nombre: 'Transporte', color: '#1f9bd8', icono: 'transporte' },
  { id: 'casa', nombre: 'Casa', color: '#8a5cf0', icono: 'casa' },
  { id: 'servicios', nombre: 'Servicios', color: '#d99a06', icono: 'servicios' },
  { id: 'salud', nombre: 'Salud', color: '#12a071', icono: 'salud' },
  { id: OTROS, nombre: 'Otros', color: '#7b8496', icono: 'otros' },
]

export const categoriaPorId = (categorias: Categoria[], id: string) =>
  categorias.find((c) => c.id === id) ?? categorias.find((c) => c.id === OTROS) ?? CATEGORIAS[CATEGORIAS.length - 1]!

/** Convierte "12.5" o "12,50" a céntimos. Devuelve null si no es un monto mayor que cero. */
export function leerMonto(texto: string): number | null {
  const m = /^(\d{1,7})(?:[.,](\d{0,2}))?$/.exec(texto.trim())
  if (!m) return null
  const centimos = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'))
  return centimos > 0 ? centimos : null
}

export const montoEditable = (centimos: number) => (centimos / 100).toFixed(2)

const formato = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export const soles = (centimos: number) => `S/ ${formato.format(centimos / 100)}`

const dos = (n: number) => String(n).padStart(2, '0')

export const fechaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`

export const mesDe = (fecha: string) => fecha.slice(0, 7)

export function moverMes(mes: string, pasos: number) {
  const [a, m] = mes.split('-').map(Number) as [number, number]
  return mesDe(fechaLocal(new Date(a, m - 1 + pasos, 1)))
}

/** El número de operación identifica al gasto, así un comprobante no se registra dos veces. */
export const idGasto = (origen: Origen, operacion: string) =>
  operacion
    ? `${origen.toLowerCase()}_${operacion}`
    : `manual_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

/** Si la captura no muestra la operación, la fecha y el monto leídos hacen de identificador. */
export const idComprobante = ({ origen, operacion, fecha, monto }: Comprobante) =>
  !operacion && fecha && monto ? `${origen.toLowerCase()}_${fecha}_${monto}` : idGasto(origen, operacion)

export const delMes = <T extends Ingreso>(movimientos: T[], mes: string) =>
  movimientos
    .filter((g) => mesDe(g.fecha) === mes)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado)

export const sumar = (movimientos: Pick<Gasto, 'monto'>[]) => movimientos.reduce((t, g) => t + g.monto, 0)

export function resumenPorCategoria(gastos: Gasto[], categorias: Categoria[]) {
  const total = sumar(gastos)
  return categorias.map((categoria) => {
    const suma = sumar(gastos.filter((g) => categoriaPorId(categorias, g.categoria).id === categoria.id))
    return { categoria, total: suma, porcentaje: total ? (suma / total) * 100 : 0 }
  })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
}

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * Cada banco escribe distinto a la misma persona: "Rosa Qui" en Yape es "Rosa M Quispe T" en Interbank.
 * Coinciden si empiezan por el mismo nombre y las palabras del más corto inician alguna del otro.
 */
export function mismaPersona(a: string, b: string) {
  const palabras = (s: string) => normalizar(s).split(/[^\p{L}\d]+/u).filter((p) => p.length > 2)
  const [corto, largo] = [palabras(a), palabras(b)].sort((x, y) => x.length - y.length) as [string[], string[]]
  return (
    corto.length > 1 &&
    corto[0] === largo[0] &&
    corto.slice(1).every((p) => largo.slice(1).some((q) => p.startsWith(q) || q.startsWith(p)))
  )
}

/** Categoría usada la última vez con ese destinatario, si la hay. */
export function sugerirCategoria(gastos: Gasto[], destinatario: string): string | null {
  const buscado = normalizar(destinatario)
  if (!buscado) return null
  const previos = [...gastos].sort((a, b) => b.creado - a.creado)
  const exacto = previos.find((g) => normalizar(g.destinatario) === buscado)
  return (exacto ?? previos.find((g) => mismaPersona(g.destinatario, buscado)))?.categoria ?? null
}

/** Agrupa por día movimientos ya ordenados por fecha. */
export function agruparPorDia<T extends Ingreso>(movimientos: T[]) {
  const dias = new Map<string, T[]>()
  for (const g of movimientos) {
    const dia = g.fecha.slice(0, 10)
    dias.set(dia, [...(dias.get(dia) ?? []), g])
  }
  return [...dias].map(([dia, lista]) => ({ dia, lista }))
}

const minutos = (fecha: string) => new Date(fecha).getTime() / 60_000

/** Aviso para un movimiento que quizá no haya que registrar. registrados son los de su mismo tipo. */
export function dudaDe(p: Pendiente, registrados: Ingreso[], nombre: string): string | null {
  if (nombre && mismaPersona(p.destinatario.replace(/^plin-/i, ''), nombre)) return 'Parece un envío a ti mismo'
  const repetido = registrados.some((g) => g.monto === p.monto && Math.abs(minutos(g.fecha) - minutos(p.fecha)) <= 5)
  return repetido ? 'Quizá ya lo registraste' : null
}

/** Pago detectado por la app de Android: llega al instante, pero sin número de operación. */
export const esAviso = (id: string) => id.startsWith('aviso_')

/**
 * Un mismo pago puede llegar por aviso y por correo. Se queda el del correo, que trae el número de operación.
 * Si el aviso ya se confirmó, el gasto toma la operación del correo y no se vuelve a preguntar.
 * Los ingresos solo llegan por aviso: nunca se unen con un pago.
 */
export function conciliar(pendientes: Pendiente[], gastos: Gasto[], ingresos: Ingreso[] = []) {
  const mismoPago = (a: Pendiente | Gasto, b: Pendiente) =>
    a.origen === b.origen && a.monto === b.monto && Math.abs(minutos(a.fecha) - minutos(b.fecha)) <= 5
  const nuevos = pendientes.filter((p) => !p.tipo && !gastos.some((g) => g.id === p.id))
  const avisos = nuevos.filter((p) => esAviso(p.id))
  const confirmados = gastos.filter((g) => esAviso(g.id) && !g.operacion)
  const completar: Gasto[] = []
  /** Correos sin nombre que lo toman del aviso: hay que guardarlos antes de borrar el aviso. */
  const nombrados: Pendiente[] = []
  const visibles: Pendiente[] = []

  for (const p of nuevos.filter((x) => !esAviso(x.id))) {
    // Cada aviso corresponde a un solo correo: dos pagos iguales seguidos siguen siendo dos.
    const i = confirmados.findIndex((g) => mismoPago(g, p))
    if (i >= 0) {
      completar.push({ ...confirmados.splice(i, 1)[0]!, operacion: (p.operacion || p.id).slice(0, 40) })
      continue
    }
    const j = avisos.findIndex((a) => mismoPago(a, p))
    const aviso = j >= 0 ? avisos.splice(j, 1)[0] : undefined
    const nombrado = aviso?.destinatario && !p.destinatario ? { ...p, destinatario: aviso.destinatario } : p
    if (nombrado !== p) nombrados.push(nombrado)
    visibles.push(nombrado)
  }
  visibles.push(...avisos, ...pendientes.filter((p) => p.tipo && !ingresos.some((i) => i.id === p.id)))
  const sobran = pendientes.filter((p) => !visibles.some((v) => v.id === p.id)).map((p) => p.id)
  return { visibles, sobran, completar, nombrados }
}

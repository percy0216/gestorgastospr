import { type Gasto, type Ingreso, leerMonto, sumar } from './gastos'

/** Todo el dinero que la persona dijo tener en un momento, entre bancos y efectivo. */
export interface Saldo {
  /** En céntimos. */
  monto: number
  /** Fecha y hora local, "AAAA-MM-DDTHH:mm". */
  fecha: string
  /** El mismo momento en milisegundos: desempata lo registrado en ese minuto. */
  creado: number
}

/** Lo anterior al saldo ya estaba contado en él, aunque se registre después. */
const despues = (s: Saldo) => (m: Ingreso) => m.fecha > s.fecha || (m.fecha === s.fecha && m.creado > s.creado)

/** Lo que debería haber ahora: saldo anotado + lo que entró − lo que salió desde entonces. */
export const saldoActual = (s: Saldo, gastos: Gasto[], ingresos: Ingreso[]) =>
  s.monto + sumar(ingresos.filter(despues(s))) - sumar(gastos.filter(despues(s)))

/** Como leerMonto, pero un saldo sí puede ser cero. */
export const leerSaldo = (texto: string) => (/^0+([.,]0{0,2})?$/.test(texto.trim()) ? 0 : leerMonto(texto))

import { expect, test } from 'vitest'
import type { Gasto, Ingreso } from './gastos'
import { leerSaldo, saldoActual } from './saldo'

const mov = (fecha: string, monto: number, creado = 0): Ingreso => ({ id: fecha, fecha, monto, creado, destinatario: '', operacion: '', origen: 'manual' })
const gasto = (...a: Parameters<typeof mov>): Gasto => ({ ...mov(...a), categoria: 'otros' })
const saldo = { monto: 10000, fecha: '2026-12-28T10:00', creado: 50 }

test('suma lo que entra y resta lo que sale desde que se anotó el saldo', () => {
  expect(saldoActual(saldo, [gasto('2026-12-28T12:00', 1500)], [mov('2026-12-29T09:00', 4000)])).toBe(12500)
})

test('lo anterior no cuenta aunque se registre tarde; en el mismo minuto decide el orden', () => {
  expect(saldoActual(saldo, [gasto('2026-12-27T12:00', 1500, 99)], [mov('2026-12-28T09:59', 700, 99)])).toBe(10000)
  expect(saldoActual(saldo, [gasto('2026-12-28T10:00', 300, 40), gasto('2026-12-28T10:00', 200, 60)], [])).toBe(9800)
})

test('acepta un saldo en cero', () => {
  expect(leerSaldo('0')).toBe(0)
  expect(leerSaldo('0.00')).toBe(0)
  expect(leerSaldo('1240.5')).toBe(124050)
  expect(leerSaldo('')).toBeNull()
  expect(leerSaldo('abc')).toBeNull()
})

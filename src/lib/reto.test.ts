import { expect, test } from 'vitest'
import { type Reto, SEMANAS, ahorrado, alternarSemana, inicioSemana, metaTotal, montoSemana, semanaActual } from './reto'

const reto = (r: Partial<Reto> = {}): Reto => ({ inicial: 200, inicio: '2026-12-28', pareja: false, marcadas: [], ...r })
const hasta = (n: number) => SEMANAS.slice(0, n)

test.each([
  // inicial, semana, monto, acumulado: filas de la tabla del reto, en soles
  [1, 1, 1, 1], [1, 10, 10, 55], [1, 26, 26, 351], [1, 45, 45, 1035], [1, 52, 52, 1378],
  [2, 2, 4, 6], [2, 13, 26, 182], [2, 32, 64, 1056], [2, 52, 104, 2756],
  [3, 7, 21, 84], [3, 26, 78, 1053], [3, 40, 120, 2460], [3, 52, 156, 4134],
])('con S/ %i, la semana %i es S/ %i y acumula S/ %i', (inicial, n, monto, acumulado) => {
  const r = reto({ inicial: inicial * 100, marcadas: hasta(n) })
  expect(montoSemana(r, n)).toBe(monto * 100)
  expect(ahorrado(r)).toBe(acumulado * 100)
})

test('meta total, monto libre y pareja', () => {
  expect(metaTotal(reto())).toBe(275600)
  expect(metaTotal(reto({ pareja: true }))).toBe(551200)
  expect(metaTotal(reto({ inicial: 150 }))).toBe(206700)
  expect(ahorrado(reto({ pareja: true, marcadas: [1, 2] }))).toBe(1200)
})

test('la semana actual sale de la fecha de inicio', () => {
  expect(semanaActual('2026-12-28', '2026-12-27')).toBe(0)
  expect(semanaActual('2026-12-28', '2026-12-28T23:59')).toBe(1)
  expect(semanaActual('2026-12-28', '2027-01-03')).toBe(1)
  expect(semanaActual('2026-12-28', '2027-01-04')).toBe(2)
  expect(semanaActual('2026-12-28', '2027-12-26')).toBe(52)
  expect(semanaActual('2026-12-28', '2027-12-27')).toBe(53)
  expect(inicioSemana('2026-12-28', 52)).toBe('2027-12-20')
})

test('marca y desmarca', () => {
  const r = alternarSemana(alternarSemana(reto(), 3), 1)
  expect(r.marcadas).toEqual([1, 3])
  expect(alternarSemana(r, 3).marcadas).toEqual([1])
})

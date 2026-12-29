import { expect, test } from 'vitest'
import {
  CATEGORIAS, type Gasto, agruparPorDia, conciliar, dudaDe, delMes, idComprobante, idGasto, leerMonto, moverMes, resumenPorCategoria, soles, sugerirCategoria,
} from './gastos'

const gasto = (p: Partial<Gasto>): Gasto => ({
  id: 'x', fecha: '2026-12-10T10:00', monto: 1000, destinatario: 'Bodega Rosa',
  categoria: 'comida', operacion: '', origen: 'manual', creado: 1, ...p,
})

test('lee montos en céntimos exactos', () => {
  expect(leerMonto('12.5')).toBe(1250)
  expect(leerMonto('12,50')).toBe(1250)
  expect(leerMonto('19.99')).toBe(1999)
  expect(leerMonto('7')).toBe(700)
  expect(leerMonto('7.')).toBe(700)
})

test('rechaza montos inválidos', () => {
  for (const t of ['', '0', '0.00', '-5', '1.234', 'abc', '1e3']) expect(leerMonto(t)).toBeNull()
})

test('muestra soles', () => expect(soles(123450)).toBe('S/ 1,234.50'))

test('cambia de mes cruzando el año', () => {
  expect(moverMes('2026-12', 1)).toBe('2027-01')
  expect(moverMes('2026-01', -1)).toBe('2025-12')
})

test('la misma operación produce el mismo id', () => {
  expect(idGasto('Yape', '123')).toBe('yape_123')
  expect(idGasto('Yape', '123')).not.toBe(idGasto('BCP', '123'))
  expect(idGasto('manual', '')).not.toBe(idGasto('manual', ''))
})

test('filtra el mes y ordena del más reciente al más antiguo', () => {
  const r = delMes(
    [gasto({ id: 'a', fecha: '2026-12-01T00:00' }), gasto({ id: 'b', fecha: '2026-12-31T23:59' }), gasto({ id: 'c', fecha: '2026-11-30T23:59' })],
    '2026-12',
  )
  expect(r.map((g) => g.id)).toEqual(['b', 'a'])
})

test('resume por categoría de mayor a menor', () => {
  const r = resumenPorCategoria([gasto({ monto: 2500 }), gasto({ monto: 7500, categoria: 'casa' })], CATEGORIAS)
  expect(r.map((x) => [x.categoria.id, x.porcentaje])).toEqual([['casa', 75], ['comida', 25]])
})

test('sugiere la última categoría del destinatario, sin importar tildes ni mayúsculas', () => {
  const previos = [
    gasto({ destinatario: 'José Pérez', categoria: 'otros', creado: 1 }),
    gasto({ destinatario: 'José Pérez', categoria: 'casa', creado: 2 }),
  ]
  expect(sugerirCategoria(previos, 'JOSE  PEREZ')).toBe('casa')
  expect(sugerirCategoria(previos, 'Otra persona')).toBeNull()
  expect(sugerirCategoria([gasto({ destinatario: '' })], '')).toBeNull()
})

test('reconoce a la misma persona aunque cada banco la escriba distinto', () => {
  const previos = [gasto({ destinatario: 'Rosa Qui', categoria: 'casa' })]
  expect(sugerirCategoria(previos, 'Rosa M Quispe T')).toBe('casa')
  expect(sugerirCategoria(previos, 'Rosa Ramos')).toBeNull()
  expect(sugerirCategoria(previos, 'Rosa')).toBeNull()
  expect(sugerirCategoria(previos, 'Luis Quispe')).toBeNull()
})

test('un comprobante sin operación legible tampoco se duplica', () => {
  const c = { origen: 'BBVA' as const, operacion: '', fecha: '2026-12-04T13:14', monto: 4000, destinatario: 'X' }
  expect(idComprobante(c)).toBe('bbva_2026-12-04T13:14_4000')
  expect(idComprobante({ ...c, operacion: '99' })).toBe('bbva_99')
})

test('agrupa por día sin perder el orden', () => {
  const g = [gasto({ id: 'a', fecha: '2026-12-02T20:00' }), gasto({ id: 'b', fecha: '2026-12-02T08:00' }), gasto({ id: 'c', fecha: '2026-12-01T08:00' })]
  expect(agruparPorDia(g).map((d) => [d.dia, d.lista.map((x) => x.id)])).toEqual([['2026-12-02', ['a', 'b']], ['2026-12-01', ['c']]])
})

test('avisa si un pago del correo es a uno mismo o parece repetido', () => {
  const p = { id: 'p', fecha: '2026-12-22T19:03', monto: 2000, destinatario: 'Rosa M Quispe T', operacion: '1', origen: 'BBVA' as const, nota: '' }
  expect(dudaDe(p, [], 'ROSA MARIA QUISPE')).toBe('Parece un envío a ti mismo')
  expect(dudaDe({ ...p, destinatario: 'PLIN-Rosa Maria Quispe' }, [], 'Rosa Quispe')).toBe('Parece un envío a ti mismo')
  expect(dudaDe(p, [], 'Luis Ramos')).toBeNull()
  expect(dudaDe(p, [gasto({ monto: 2000, fecha: '2026-12-22T19:05' })], 'Luis Ramos')).toBe('Quizá ya lo registraste')
  expect(dudaDe(p, [gasto({ monto: 2000, fecha: '2026-12-22T19:30' })], '')).toBeNull()
})

test('un pago que llega por aviso y por correo cuenta una sola vez', () => {
  const correo = { id: 'bbva_A1', fecha: '2026-12-28T10:11', monto: 100, destinatario: '', operacion: 'A1', origen: 'BBVA' as const, nota: '' }
  const aviso = { ...correo, id: 'aviso_1', fecha: '2026-12-28T10:10', destinatario: 'Rosa M Quispe T', operacion: '' }
  const ids = (r: ReturnType<typeof conciliar>) => r.visibles.map((p) => p.id)

  const juntos = conciliar([aviso, correo], [])
  expect(juntos.visibles).toEqual([{ ...correo, destinatario: 'Rosa M Quispe T' }])
  expect(juntos.sobran).toEqual(['aviso_1'])
  expect(juntos.nombrados).toEqual(juntos.visibles)

  const hecho = gasto({ ...aviso, id: 'aviso_1' })
  const tarde = conciliar([correo], [hecho])
  expect(tarde).toEqual({ visibles: [], sobran: ['bbva_A1'], completar: [{ ...hecho, operacion: 'A1' }], nombrados: [] })
  // Con la operación ya puesta, otro pago igual no se confunde con este.
  expect(ids(conciliar([{ ...correo, id: 'bbva_B2', operacion: 'B2' }], [{ ...hecho, operacion: 'A1' }]))).toEqual(['bbva_B2'])

  expect(ids(conciliar([aviso, { ...aviso, id: 'aviso_2' }, correo], []))).toEqual(['bbva_A1', 'aviso_2'])
  expect(ids(conciliar([aviso, { ...correo, fecha: '2026-12-28T10:30' }], []))).toEqual(['bbva_A1', 'aviso_1'])
})

test('un ingreso detectado no se une con un pago igual y desaparece al guardarlo', () => {
  const cobro = { id: 'aviso_i', fecha: '2026-12-28T10:00', monto: 500, destinatario: 'Rosa', operacion: '', origen: 'BBVA', nota: '', tipo: 'ingreso' } as const
  const { tipo: _, ...sinTipo } = cobro
  const correo = { ...sinTipo, id: 'bbva_1', operacion: '1' }
  expect(conciliar([cobro, correo], []).visibles).toEqual([correo, cobro])
  const { nota: __, ...datos } = sinTipo
  expect(conciliar([cobro, correo], [], [{ ...datos, creado: 1 }])).toMatchObject({ visibles: [correo], sobran: ['aviso_i'] })
})

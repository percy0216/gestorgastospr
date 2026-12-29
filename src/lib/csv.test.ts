import { expect, test } from 'vitest'
import { aCsv } from './csv'
import { CATEGORIAS, type Gasto, type Ingreso } from './gastos'

const base: Gasto = { id: 'a', fecha: '2026-12-01T09:05', monto: 120950, destinatario: 'Bodega "Luz"', categoria: 'comida', operacion: '001', origen: 'Yape', creado: 1 }

const { categoria: _, ...resto } = base
const ingreso: Ingreso = { ...resto, fecha: '2026-11-30T08:00', destinatario: 'Sueldo', origen: 'BBVA' }

test('exporta del más nuevo al más antiguo, con comillas escapadas', () => {
  const lineas = aCsv([base, { ...base, fecha: '2026-12-02T10:00', destinatario: '=1+1', origen: 'manual', categoria: 'borrada' }], [ingreso], CATEGORIAS).split('\r\n')
  expect(lineas[0]).toBe('\uFEFFFecha,Hora,Tipo,Monto (S/),Persona,Categoría,Origen,Operación')
  expect(lineas[1]).toBe(`2026-12-02,10:00,Gasto,1209.50,"'=1+1","Otros",A mano,"001"`)
  expect(lineas[2]).toBe('2026-12-01,09:05,Gasto,1209.50,"Bodega ""Luz""","Comida",Yape,"001"')
  expect(lineas[3]).toBe('2026-11-30,08:00,Ingreso,1209.50,"Sueldo",,BBVA,"001"')
})

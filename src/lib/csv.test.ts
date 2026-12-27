import { expect, test } from 'vitest'
import { aCsv } from './csv'
import { CATEGORIAS, type Gasto } from './gastos'

const base: Gasto = { id: 'a', fecha: '2026-12-01T09:05', monto: 120950, destinatario: 'Bodega "Luz"', categoria: 'comida', operacion: '001', origen: 'Yape', creado: 1 }

test('exporta del más nuevo al más antiguo, con comillas escapadas', () => {
  const lineas = aCsv([base, { ...base, fecha: '2026-12-02T10:00', destinatario: '=1+1', origen: 'manual', categoria: 'borrada' }], CATEGORIAS).split('\r\n')
  expect(lineas[0]).toBe('\uFEFFFecha,Hora,Monto (S/),A quién,Categoría,Origen,Operación')
  expect(lineas[1]).toBe(`2026-12-02,10:00,1209.50,"'=1+1","Otros",A mano,"001"`)
  expect(lineas[2]).toBe('2026-12-01,09:05,1209.50,"Bodega ""Luz""","Comida",Yape,"001"')
})

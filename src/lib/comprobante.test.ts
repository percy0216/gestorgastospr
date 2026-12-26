import { expect, test } from 'vitest'
import { interpretar, leerFecha, separarMonto, validarMonto } from './comprobante'

// Textos con la forma real de las capturas, pero con datos inventados.
const lineas = (t: string) =>
  t.trim().split('\n').map((texto, i) => ({ texto, arriba: i * 100, abajo: i * 100 + 50 }))

test('interpreta un pago de Yape', () => {
  const r = interpretar(lineas(`22:30 83%
JOSÉ
¡Yapeaste! S Compartir
70.10
Rosa Qui*
E 11 nov. 2026 | () 10:22 p. m.
CÓDIGO DE SEGURIDAD 1 2 3
Nro. de celular XXX XXX 456
Destino Plin
Nro. de operación 1234567
2 PIZZAS A SOLO S/ 47.90`))
  expect(r).toEqual({
    origen: 'Yape', fecha: '2026-11-11T22:22', destinatario: 'Rosa Qui', operacion: '1234567',
    zonaMonto: { arriba: 250, abajo: 400 },
  })
})

test('interpreta un envío de BBVA', () => {
  const r = interpretar(lineas(`Operación exitosa
27 noviembre 2026, 08:47 h
Importe enviado
Entidad de destino Yape
Comisión S/ 0.00
Número de operación 12ADE8O12B40
Contacto Rosa m quispe t
* 1111
Cuenta de origen Cuenta digital BBVA`))
  expect(r).toMatchObject({
    origen: 'BBVA', fecha: '2026-11-27T08:47', destinatario: 'Rosa m quispe t', operacion: '12ADE8012B40',
    zonaMonto: { arriba: 250, abajo: 300 },
  })
})

test('interpreta un servicio de BBVA: une el nombre partido e ignora el vencimiento', () => {
  const r = interpretar(lineas(`Importe pagado
Información del pago
Fecha de vencimiento 17 sept 2026 10:00
Fecha y hora 04 dic 2026 13:14
Nombre del servicio Empresa de
agua potable
Referencia 123`))
  expect(r).toMatchObject({ fecha: '2026-12-04T13:14', destinatario: 'Empresa de agua potable', operacion: '' })
})

test('rechaza lo que no es un comprobante', () => expect(interpretar(lineas('Hola\n¿Almorzamos?'))).toBeNull())

test('convierte horas de 12 a 24', () => {
  expect(leerFecha('1 ene. 2027 12:05 a. m.')).toBe('2027-01-01T00:05')
  expect(leerFecha('1 set. 2027 12:05 p. m.')).toBe('2027-09-01T12:05')
  expect(leerFecha('1 ene. 2027')).toBeNull()
})

test('valida el monto contra la forma de la imagen', () => {
  expect(validarMonto('372.64\n', 5, 1)).toBe(37264)
  expect(validarMonto('1,250.00', 6, 2)).toBe(125000)
  expect(validarMonto('150', 3, 0)).toBe(15000)
  expect(validarMonto('510', 3, 1)).toBeNull() // se perdió el punto de 5.10
  expect(validarMonto('70.10', 3, 1)).toBeNull() // sobra un dígito
})

test('quita el "S/" en alto (Yape) y en la base (BBVA)', () => {
  const t = (x0: number, y0: number, y1: number) => ({ x0, x1: x0 + 8, y0, y1 })
  expect(separarMonto([t(0, 0, 70), t(10, 0, 72), t(20, 0, 100), t(30, 85, 100), t(40, 0, 100)])).toMatchObject({ digitos: 2, separadores: 1 })
  expect(separarMonto([t(0, 0, 80), t(10, 0, 80), t(20, 0, 80), t(30, 70, 80), t(40, 0, 80)])).toMatchObject({ digitos: 2, separadores: 1 })
})

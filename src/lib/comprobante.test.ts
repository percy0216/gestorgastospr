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
    monto: null, zonaOperacion: null, origen: 'Yape', fecha: '2026-11-11T22:22', destinatario: 'Rosa Qui', operacion: '1234567',
    zonaMonto: { arriba: 251, abajo: 400 },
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
    zonaMonto: { arriba: 251, abajo: 300 },
  })
})

test('interpreta un servicio de BBVA: une el nombre partido e ignora el vencimiento', () => {
  const r = interpretar(lineas(`Importe pagado
Información del pago
Fecha de vencimiento 17 sept 2026 10:00
Fecha y hora 04 dic 2026 13:14
Nombre del servicio Empresa de
agua potable
Forma de pago Cuenta Digital Bbva`))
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

test('interpreta un Plin de Interbank sin guardar el celular', () => {
  const r = interpretar(lineas(`Constancia
¡Pago exitoso!
s/ 28.00
Enviado a:
Rosa M Quispe T
999 888 777 - Yape
Comisión:
GRATIS
Fecha y hora:
24 Jul 2026 05:48 PM
Código de operación:
12345678`))
  expect(r).toMatchObject({
    origen: 'Interbank', fecha: '2026-07-24T17:48', destinatario: 'Rosa M Quispe T', operacion: '12345678',
    zonaMonto: { arriba: 151, abajo: 300 },
  })
  expect(JSON.stringify(r)).not.toContain('999')
})

test('interpreta un QR de Interbank: comercio en dos líneas y operación ilegible para releer', () => {
  const r = interpretar(lineas(`Constancia
Pagaste a través de QR
Medio de pago:
Débito Clásica
4111 11** **** 1111
Comercio:
Izi*bodega
Rosita
Fecha y hora:
21 Nov 2026 11:54 PM
Código de operación:
OS7/5015`))
  expect(r).toMatchObject({
    origen: 'Interbank', destinatario: 'Izi*bodega Rosita', operacion: '', zonaOperacion: { arriba: 1052, abajo: 1156 },
  })
})

test('interpreta un Plin de BBVA', () => {
  const r = interpretar(lineas(`Pagar con Plin
Plin enviado
Importe total
Fecha y hora 17 setiembre 2026, 23:37h
Nombre del contacto Rosa Milagros Quispe ...
Número de operación 12ABCD34EF56`))
  expect(r).toMatchObject({ origen: 'BBVA', fecha: '2026-09-17T23:37', destinatario: 'Rosa Milagros Quispe', operacion: '12ABCD34EF56' })
})

test('un banco desconocido queda como Otro, con el monto solo si está completo', () => {
  const t = 'Transferencia exitosa\nComisión S/ 1.00\nMonto S/ 1,250.50\n10 dic 2026 10:00 am\nBeneficiario Rosa Quispe'
  expect(interpretar(lineas(t))).toMatchObject({ origen: 'Otro', monto: 125050, fecha: '2026-12-10T10:00', destinatario: 'Rosa Quispe' })
  expect(interpretar(lineas(t.replace('1,250.50', '125')))).toMatchObject({ origen: 'Otro', monto: null })
  expect(interpretar(lineas('Importe pagado\nPago realizado\n10 dic 2026 10:00'))).toMatchObject({ origen: 'Otro' })
})

test('no toma como gasto un pago recibido ni un chat', () => {
  expect(interpretar(lineas('¡Te yapearon!\nS/ 20.00\n10 dic. 2026 10:00 a. m.\nNro. de operación 1234567'))).toBeNull()
  expect(interpretar(lineas('ya hice el pago exitoso\njaja ok'))).toBeNull()
})

test('ante trazos dudosos no lee el monto', () => {
  const t = (x0: number, x1: number, y0: number, y1: number) => ({ x0, x1, y0, y1 })
  // "S/" pegados en un solo trazo ancho: quitar dos trazos borraría un dígito.
  expect(separarMonto([t(0, 95, 0, 80), t(100, 140, 0, 80), t(150, 190, 0, 80)]).digitos).toBe(0)
  // La barra baja de la línea base, como en el QR de Interbank.
  expect(separarMonto([t(0, 35, 0, 46), t(38, 60, 0, 53), t(70, 90, 0, 46), t(95, 130, 0, 46), t(135, 142, 38, 46), t(150, 185, 0, 46), t(190, 225, 0, 46)]))
    .toMatchObject({ digitos: 4, separadores: 1 })
})

test('reconoce la constancia de Interbank aunque venga sin título', () => {
  const r = interpretar(lineas('¡Pago exitoso!\ns/ 28.00\nEnviado a:\nRosa M Quispe T\nFecha y hora:\n24 Jul 2026 05:48 PM\nCódigo de operación:\n12345678'))
  expect(r).toMatchObject({ origen: 'Interbank', operacion: '12345678' })
})

import { expect, test } from 'vitest'
import codigo from '../../correo/Codigo.gs?raw'

interface Pago { origen: string; monto: number; nota: string; destinatario: string; operacion: string; fecha: string }
// El script de Google no usa módulos: se evalúa y se toman sus funciones puras.
const { aTexto, leerPago, textoRecordatorio } = new Function(`${codigo}; return { aTexto, leerPago, textoRecordatorio }`)() as {
  aTexto: (h: string) => string
  leerPago: (t: string, f: string) => Pago | null
  textoRecordatorio: (n: number) => { titulo: string }
}
const LLEGADA = '2026-12-26T10:00'

test('lee un consumo con tarjeta BCP desde HTML', () => {
  const html = `<style>.a{}</style><p>Hola <b>Rosa,</b></p><h1>Realizaste un consumo de <b>S/&nbsp;1,209.90</b> con tu <b>Tarjeta de D&eacute;bito BCP</b>
    en <b>IZI*T100 BODEGA*001.</b></h1><p>Por tu seguridad, te enviamos los datos</p><td>Fecha y hora</td><td>23 de diciembre de 2026 - 04:18 PM</td>
    <td>Empresa</td><td>IZI*T100 BODEGA*001</td><td>N&uacute;mero de operaci&oacute;n</td><td>123456</td>`
  expect(leerPago(aTexto(html), LLEGADA)).toEqual({
    origen: 'BCP', monto: 120990, nota: '', destinatario: 'IZI*T100 BODEGA*001', operacion: '123456', fecha: '2026-12-23T16:18',
  })
})

test('lee un plineo de BBVA', () => {
  const t = 'Hola, ROSA Plineaste S/ 20.00 a Luis J Ramos M Detalles de tu plineo Celular: •1111 Destino: Yape ITF: S/ 0.00 Fecha y hora: 22 de diciembre, 2026 19:03 Número de operación: 1A2B3C4D5E6F ¿Necesitas pagar'
  expect(leerPago(t, LLEGADA)).toMatchObject({ origen: 'BBVA', monto: 2000, destinatario: 'Luis J Ramos M', operacion: '1A2B3C4D5E6F', fecha: '2026-12-22T19:03' })
})

test('un pago QR de BBVA sin detalles usa la fecha de llegada', () => {
  const t = 'BBVA Hola, ROSA Has realizado con éxito la operación: Pagar con QR Importe pagado S/ 14.92'
  expect(leerPago(t, LLEGADA)).toMatchObject({ origen: 'BBVA', monto: 1492, destinatario: '', operacion: '', fecha: LLEGADA })
})

test('en dólares pide el monto en soles', () => {
  const t = 'Realizaste un consumo de US$ 5.00 con tu Tarjeta de Débito BCP en STREAMING. Por tu seguridad'
  expect(leerPago(t, LLEGADA)).toMatchObject({ monto: 0, nota: 'Pagaste US$ 5.00', destinatario: 'STREAMING' })
})

test('ignora publicidad y dinero recibido', () => {
  expect(leerPago('Aprovecha tu crédito de S/ 5,000.00', LLEGADA)).toBeNull()
  expect(leerPago('Te plinearon S/ 20.00', LLEGADA)).toBeNull()
})

test('el recordatorio cuenta lo pendiente', () => {
  expect(textoRecordatorio(0).titulo).toBe('¿Pagaste algo hoy?')
  expect(textoRecordatorio(1).titulo).toBe('Te queda 1 gasto por confirmar')
  expect(textoRecordatorio(4).titulo).toBe('Te quedan 4 gastos por confirmar')
})

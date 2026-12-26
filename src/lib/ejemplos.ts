import { type Gasto, fechaLocal } from './gastos'

// Datos inventados para ver la app llena antes de registrar gastos propios.
export const esEjemplo = (g: Gasto) => g.id.startsWith('ejemplo_')

export function gastosDeEjemplo(): Gasto[] {
  const hoy = new Date()
  const filas: [number, number, string, string][] = [
    [0, 1450, 'Menú Doña Carmen', 'comida'],
    [1, 600, 'Mototaxi Central', 'transporte'],
    [2, 8990, 'Internet del hogar', 'servicios'],
    [3, 3275, 'Botica San Juan', 'salud'],
    [5, 12640, 'Mercado Modelo', 'comida'],
    [8, 35000, 'Alquiler cuarto', 'casa'],
  ]
  return filas.map(([dias, monto, destinatario, categoria], i) => {
    // Nunca antes del día 1, para que todos caigan en el mes actual.
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), Math.max(1, hoy.getDate() - dias), 8 + i, 15)
    return {
      id: `ejemplo_${i}`, fecha: fechaLocal(d), monto, destinatario, categoria,
      operacion: '', origen: 'manual', creado: hoy.getTime() - i,
    }
  })
}

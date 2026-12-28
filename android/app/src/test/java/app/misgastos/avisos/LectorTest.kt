package app.misgastos.avisos

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LectorTest {
    @Test fun `Plin enviado desde BBVA`() =
        assertEquals(Movimiento(Tipo.PAGO, 100, "Rosa M Quispe T"), interpretar("Plineaste S/1 a Rosa M Quispe T ."))

    @Test fun `Plin recibido en BBVA`() =
        assertEquals(Movimiento(Tipo.RECIBIDO, 1250, "ROSA MARIA QUISPE TA"), interpretar("ROSA MARIA QUISPE TA te plineó S/12.50 ."))

    @Test fun `pago recibido en Yape`() =
        assertEquals(Movimiento(Tipo.RECIBIDO, 120990, "Rosa Maria Quispe"), interpretar("Yape! Rosa Maria Quispe te envió un pago por S/ 1,209.90"))

    @Test fun `consumo con tarjeta`() =
        assertEquals(Movimiento(Tipo.PAGO, 990, "BODEGA LUZ"), interpretar("Realizaste un consumo de S/ 9.90 con tu Tarjeta de Débito en BODEGA LUZ."))

    @Test fun `un texto nuevo con monto queda por revisar`() =
        assertEquals(Movimiento(Tipo.DESCONOCIDO, 500, ""), interpretar("Tu operación por S/ 5.0 fue exitosa"))

    @Test fun `no guarda claves ni mensajes sin dinero`() {
        assertNull(interpretar("Tu código es 123456 para pagar S/ 50.00"))
        assertNull(interpretar("Conoce lo nuevo de tu app"))
    }
}

package app.misgastos.avisos

import org.junit.Assert.assertEquals
import org.junit.Test

class ResumenTest {
    private val hoy = "2026-12-28"
    private fun resumir(hoy: String, movs: List<Mov>, saldo: Saldo?) = resumir(Dia(hoy, movs, saldo))
    private fun mov(id: String, hora: String, monto: Long, ingreso: Boolean = false, porConfirmar: Boolean = false, op: String = "", dia: String = hoy, creado: Long = 9) =
        Mov(id, "${dia}T$hora", monto, "BBVA", op, creado, ingreso, porConfirmar)

    @Test fun `gastos e ingresos con saldo`() = assertEquals(
        Texto("Hoy gastaste S/ 35.00 y recibiste S/ 100.00", "Tu saldo subió S/ 65.00. Tienes S/ 1,260.00."),
        resumir(hoy, listOf(mov("a", "09:00", 3500), mov("b", "10:00", 10000, ingreso = true), mov("c", "10:00", 500, dia = "2026-12-27")), Saldo(120000, "2026-12-27T08:00", 1)),
    )

    @Test fun `solo gastos, sin saldo anotado`() =
        assertEquals(Texto("Hoy gastaste S/ 5.00", "Tu saldo bajó S/ 5.00."), resumir(hoy, listOf(mov("a", "09:00", 500)), null))

    @Test fun `un dia sin nada`() =
        assertEquals(Texto("Hoy no hay movimientos", "Si pagaste con Yape o efectivo, anótalo. Tienes S/ 10.00."), resumir(hoy, emptyList(), Saldo(1000, "2026-12-01T08:00", 1)))

    @Test fun `el mismo pago por aviso y por correo cuenta una vez`() = assertEquals(
        Texto("Hoy gastaste S/ 5.00", "Tu saldo bajó S/ 5.00. Te falta confirmar 1 movimiento."),
        resumir(hoy, listOf(mov("aviso_1", "09:00", 500, porConfirmar = true), mov("bbva_1", "09:02", 500, porConfirmar = true, op = "1")), Saldo(1000, "2026-12-01T08:00", 1)),
    )

    @Test fun `el correo de un aviso ya guardado no se vuelve a contar`() = assertEquals(
        Texto("Hoy gastaste S/ 5.00", "Tu saldo bajó S/ 5.00. Tienes S/ 5.00."),
        resumir(hoy, listOf(mov("aviso_1", "09:00", 500), mov("bbva_1", "09:02", 500, porConfirmar = true, op = "1")), Saldo(1000, "2026-12-01T08:00", 1)),
    )

    @Test fun `dos pagos iguales y un ingreso igual no se confunden`() = assertEquals(
        Texto("Hoy gastaste S/ 10.00 y recibiste S/ 5.00", "Tu saldo bajó S/ 5.00. Te falta confirmar 3 movimientos."),
        resumir(hoy, listOf(mov("aviso_1", "09:00", 500, porConfirmar = true), mov("bbva_1", "09:02", 500, porConfirmar = true, op = "1"), mov("bbva_2", "09:03", 500, porConfirmar = true, op = "2"), mov("aviso_3", "09:01", 500, ingreso = true, porConfirmar = true)), null),
    )

    @Test fun `el cuadre muestra lo confirmado, aunque quede algo pendiente`() {
        val dia = Dia(hoy, listOf(mov("a", "09:00", 500), mov("aviso_1", "10:00", 700, porConfirmar = true)), Saldo(1000, "2026-12-01T08:00", 1))
        assertEquals("La app calcula S/ 5.00. Mira tus bancos y verás si falta o sobra.", cuadre(dia).detalle)
        assertEquals("Es domingo: empieza a cuadrar", cuadre(Dia(hoy, emptyList(), null)).titulo)
        assertEquals("Compara lo que dice la app con el saldo de tus bancos.", cuadre(null).detalle)
    }
}

package app.misgastos.avisos

enum class Tipo { PAGO, RECIBIDO, DESCONOCIDO }

/** monto en céntimos. */
data class Movimiento(val tipo: Tipo, val monto: Long, val persona: String)

private const val MONTO = """S/\s?(\d[\d,]*(?:\.\d{1,2})?)"""
private val IGNORAR = setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)

private val PAGOS = listOf(
    Regex("""(?:plineaste|yapeaste)\s+$MONTO\s+a\s+(.+)""", IGNORAR),
    Regex("""realizaste un consumo de\s+$MONTO.*?\sen\s+(.+)""", IGNORAR),
)
private val RECIBIDOS = listOf(
    Regex("""^(?:yape!\s*)?(.+?)\s+te\s+(?:plineó|yapeó|envió un pago por)\s+$MONTO""", IGNORAR),
)
private val CON_MONTO = Regex(MONTO, IGNORAR)
private val DELICADO = Regex("""c[oó]digo|clave|token|contraseña|otp""", IGNORAR)

private fun centimos(t: String) = t.replace(",", "").toBigDecimal().movePointRight(2).toLong()
private fun limpiar(t: String) = t.trim().trimEnd('.', ' ').replace(Regex("""\s+"""), " ").take(200)

/**
 * Interpreta el texto del aviso de un banco. Devuelve null si no habla de dinero o si puede traer una clave:
 * eso no se guarda en ninguna parte.
 */
fun interpretar(texto: String): Movimiento? {
    for (r in PAGOS) r.find(texto)?.let { return Movimiento(Tipo.PAGO, centimos(it.groupValues[1]), limpiar(it.groupValues[2])) }
    for (r in RECIBIDOS) r.find(texto)?.let { return Movimiento(Tipo.RECIBIDO, centimos(it.groupValues[2]), limpiar(it.groupValues[1])) }
    if (DELICADO.containsMatchIn(texto)) return null
    val m = CON_MONTO.find(texto) ?: return null
    return Movimiento(Tipo.DESCONOCIDO, centimos(m.groupValues[1]), "")
}

package app.misgastos.avisos

import java.text.SimpleDateFormat
import java.util.Locale
import kotlin.math.abs

/** Un gasto o ingreso, ya guardado o por confirmar. fecha es local, "AAAA-MM-DDTHH:mm". */
data class Mov(
    val id: String, val fecha: String, val monto: Long, val origen: String, val operacion: String,
    val creado: Long, val ingreso: Boolean, val porConfirmar: Boolean,
)

/** El saldo que la persona anotó (src/lib/saldo.ts). */
data class Saldo(val monto: Long, val fecha: String, val creado: Long)

data class Texto(val titulo: String, val detalle: String)

private fun minutos(fecha: String) =
    runCatching { SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).parse(fecha)!!.time / 60_000 }.getOrDefault(0L)

/** Un pago puede estar a la vez en el aviso y en el correo, o ya guardado: cuenta una sola vez, como conciliar() en src/lib/gastos.ts. */
private fun sinRepetir(movs: List<Mov>): List<Mov> {
    val guardados = movs.filter { !it.porConfirmar }
    val ids = guardados.map { it.id to it.ingreso }.toSet()
    val nuevos = movs.filter { it.porConfirmar && (it.id to it.ingreso) !in ids }
    val (avisos, correos) = nuevos.partition { it.id.startsWith("aviso_") }
    val libres = (guardados.filter { it.id.startsWith("aviso_") && it.operacion.isEmpty() } + avisos).toMutableList()
    val soloCorreo = correos.filter { c ->
        val i = libres.indexOfFirst {
            !it.ingreso && it.origen == c.origen && it.monto == c.monto && abs(minutos(it.fecha) - minutos(c.fecha)) <= 5
        }
        if (i >= 0) libres.removeAt(i)
        i < 0
    }
    return guardados + avisos + soloCorreo
}

/** El resumen de la noche. hoy es "AAAA-MM-DD"; movs trae al menos lo de hoy y lo posterior al saldo. */
fun resumir(hoy: String, movs: List<Mov>, saldo: Saldo?): Texto {
    val todos = sinRepetir(movs)
    val delDia = todos.filter { it.fecha.startsWith(hoy) }
    val gasto = delDia.filter { !it.ingreso }.sumOf { it.monto }
    val entro = delDia.filter { it.ingreso }.sumOf { it.monto }
    val faltan = todos.count { it.porConfirmar }

    val titulo = when {
        gasto > 0 && entro > 0 -> "Hoy gastaste ${soles(gasto)} y recibiste ${soles(entro)}"
        gasto > 0 -> "Hoy gastaste ${soles(gasto)}"
        entro > 0 -> "Hoy recibiste ${soles(entro)} y no gastaste"
        else -> "Hoy no hay movimientos"
    }
    val neto = entro - gasto
    val cambio = when {
        entro == 0L && gasto == 0L -> "Si pagaste con Yape o efectivo, anótalo."
        neto > 0 -> "Tu saldo subió ${soles(neto)}."
        neto < 0 -> "Tu saldo bajó ${soles(-neto)}."
        else -> "Tu saldo quedó igual."
    }
    // Con algo por confirmar, el saldo de la app todavía no está completo.
    val cierre = when {
        faltan == 1 -> "Te falta confirmar 1 movimiento."
        faltan > 1 -> "Te falta confirmar $faltan movimientos."
        saldo != null -> {
            val desde = todos.filter { it.fecha > saldo.fecha || (it.fecha == saldo.fecha && it.creado > saldo.creado) }
            "Tienes ${soles(saldo.monto + desde.sumOf { if (it.ingreso) it.monto else -it.monto })}."
        }
        else -> ""
    }
    return Texto(titulo, "$cambio $cierre".trim())
}

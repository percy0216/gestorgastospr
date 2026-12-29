package app.misgastos.avisos

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.util.Locale

fun soles(centimos: Long) = "S/ " + String.format(Locale.US, "%,.2f", centimos / 100.0)

object Avisador {
    private const val PAGOS = "pagos"
    private const val DIARIO = "diario"
    private const val ID_DIARIO = 1
    private const val ID_CUADRE = 2

    private fun gestor(c: Context) = c.getSystemService(NotificationManager::class.java)

    fun crearCanales(c: Context) = gestor(c).createNotificationChannels(
        listOf(
            NotificationChannel(PAGOS, "Movimientos detectados", NotificationManager.IMPORTANCE_DEFAULT),
            NotificationChannel(DIARIO, "Resumen del día", NotificationManager.IMPORTANCE_DEFAULT),
        ),
    )

    /** Al tocarlo se abre ese movimiento, listo para guardarlo. */
    fun avisar(c: Context, e: Entrada) =
        if (e.tipo == Tipo.RECIBIDO) mostrar(c, PAGOS, e.id.hashCode(), "Recibiste ${soles(e.monto)}", "De ${e.persona}. Toca para guardarlo.", "#/pago/${e.id}")
        else mostrar(c, PAGOS, e.id.hashCode(), "Pagaste ${soles(e.monto)}", "A ${e.persona}. Toca para ponerle categoría.", "#/pago/${e.id}")

    /** Al tocarlo se lee la captura, igual que si se compartiera. */
    fun captura(c: Context, id: Long) =
        mostrar(c, PAGOS, "captura$id".hashCode(), "Vi una captura de Yape", "Si es un pago, toca para guardarlo.", "#/compartido", id)

    fun cuadrar(c: Context, t: Texto) = mostrar(c, DIARIO, ID_CUADRE, t.titulo, t.detalle, "#/saldo")

    /** resumen es null si no se pudo leer la cuenta. */
    fun resumir(c: Context, resumen: Texto?) {
        val t = resumen ?: Texto("¿Cómo te fue hoy?", "Sin conexión no pude armar tu resumen. Toca para verlo.")
        mostrar(c, DIARIO, ID_DIARIO, t.titulo, t.detalle, "#/")
    }

    private fun mostrar(c: Context, canal: String, id: Int, titulo: String, texto: String, hash: String, captura: Long = -1) {
        val abrir = PendingIntent.getActivity(
            c, id, Intent(c, MainActivity::class.java).putExtra(EXTRA_HASH, hash).putExtra(EXTRA_CAPTURA, captura), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        gestor(c).notify(
            id,
            Notification.Builder(c, canal).setSmallIcon(R.drawable.campana).setColor(c.getColor(R.color.marca))
                .setContentTitle(titulo).setContentText(texto).setStyle(Notification.BigTextStyle().bigText(texto)).setContentIntent(abrir).setAutoCancel(true).build(),
        )
    }
}

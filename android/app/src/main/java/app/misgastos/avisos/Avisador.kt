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

    private fun gestor(c: Context) = c.getSystemService(NotificationManager::class.java)

    fun crearCanales(c: Context) = gestor(c).createNotificationChannels(
        listOf(
            NotificationChannel(PAGOS, "Pagos detectados", NotificationManager.IMPORTANCE_DEFAULT),
            NotificationChannel(DIARIO, "Recordatorio diario", NotificationManager.IMPORTANCE_DEFAULT),
        ),
    )

    /** Al tocarlo se abre ese pago, listo para ponerle categoría. */
    fun avisar(c: Context, e: Entrada) =
        mostrar(c, PAGOS, e.id.hashCode(), "Pagaste ${soles(e.monto)}", "A ${e.persona}. Toca para ponerle categoría.", "#/pago/${e.id}")

    fun recordar(c: Context, hayPorConfirmar: Boolean) =
        if (hayPorConfirmar) mostrar(c, DIARIO, ID_DIARIO, "Te quedan gastos por confirmar", "Ponles categoría y anota lo de Yape y efectivo.", "#/")
        else mostrar(c, DIARIO, ID_DIARIO, "¿Pagaste algo hoy?", "Anota lo de Yape, Interbank y efectivo. Es un minuto.", "#/")

    private fun mostrar(c: Context, canal: String, id: Int, titulo: String, texto: String, hash: String) {
        val abrir = PendingIntent.getActivity(
            c, id, Intent(c, MainActivity::class.java).putExtra(EXTRA_HASH, hash), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        gestor(c).notify(
            id,
            Notification.Builder(c, canal).setSmallIcon(R.drawable.campana).setColor(c.getColor(R.color.marca))
                .setContentTitle(titulo).setContentText(texto).setContentIntent(abrir).setAutoCancel(true).build(),
        )
    }
}

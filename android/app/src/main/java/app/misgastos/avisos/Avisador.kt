package app.misgastos.avisos

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import java.util.Locale

const val WEB = "https://mis-gastos-percy.web.app/"
fun soles(centimos: Long) = "S/ " + String.format(Locale.US, "%,.2f", centimos / 100.0)

object Avisador {
    private const val CANAL = "pagos"

    fun crearCanal(c: Context) = c.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CANAL, "Pagos detectados", NotificationManager.IMPORTANCE_DEFAULT))

    /** Al tocarlo se abre ese pago en Mis gastos. */
    fun avisar(c: Context, e: Entrada) {
        val abrir = PendingIntent.getActivity(
            c, e.id.hashCode(), Intent(Intent.ACTION_VIEW, Uri.parse("$WEB#/pago/${e.id}")), PendingIntent.FLAG_IMMUTABLE,
        )
        val n = Notification.Builder(c, CANAL).setSmallIcon(R.drawable.campana).setColor(c.getColor(R.color.marca))
            .setContentTitle("Pagaste ${soles(e.monto)}").setContentText("A ${e.persona}. Toca para ponerle categoría.")
            .setContentIntent(abrir).setAutoCancel(true).build()
        c.getSystemService(NotificationManager::class.java).notify(e.id.hashCode(), n)
    }
}

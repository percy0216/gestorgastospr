package app.misgastos.avisos

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Android la mantiene conectada. Solo mira los avisos de estas apps; los demás se descartan sin leerlos. */
class Escucha : NotificationListenerService() {
    override fun onListenerConnected() {
        conectada = true
        Capturas.vigilar(this)
        // Recupera lo que llegó mientras no estaba escuchando y sigue en pantalla.
        activeNotifications?.forEach(::revisar)
    }

    override fun onListenerDisconnected() { conectada = false }
    override fun onDestroy() { conectada = false; super.onDestroy() }
    override fun onNotificationPosted(sbn: StatusBarNotification) = revisar(sbn)

    private fun revisar(sbn: StatusBarNotification) {
        val origen = BANCOS[sbn.packageName] ?: return
        val n = sbn.notification
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val texto = (n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: n.extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: return
        val m = interpretar(texto) ?: return
        // El mismo aviso puede volver a publicarse: su contenido y su hora lo identifican.
        val hora = if (n.`when` > 0) n.`when` else sbn.postTime
        val huella = MessageDigest.getInstance("SHA-256").digest("${sbn.packageName}|$texto|$hora".toByteArray()).take(10).joinToString("") { "%02x".format(it) }
        val e = Entrada(
            id = "aviso_$huella", origen = origen, fecha = SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).format(Date(hora)),
            tipo = m.tipo, monto = m.monto, persona = m.persona, texto = if (m.tipo == Tipo.DESCONOCIDO) texto.take(300) else "", enviado = false,
        )
        if (!Registro(this).anotar(e)) return
        if (e.tipo != Tipo.DESCONOCIDO) {
            Nube.enviar(this, e)
            Avisador.avisar(this, e)
        }
        alCambiar?.invoke()
    }

    companion object {
        @Volatile var conectada = false
        var alCambiar: (() -> Unit)? = null

        private val BANCOS = mapOf(
            "com.bcp.innovacxion.yapeapp" to "Yape",
            "com.bbva.nxt_peru" to "BBVA",
            "pe.com.interbank.mobilebanking" to "Interbank",
            "com.bcp.bank.bcp" to "BCP",
        ) + (if (BuildConfig.FUENTE_EXTRA.isEmpty()) emptyMap() else mapOf(BuildConfig.FUENTE_EXTRA to "BBVA"))
    }
}

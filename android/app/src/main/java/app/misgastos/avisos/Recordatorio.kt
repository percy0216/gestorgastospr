package app.misgastos.avisos

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.Calendar
import java.util.concurrent.atomic.AtomicBoolean
import android.os.Handler
import android.os.Looper

/** Resumen del día y, los domingos, el cuadre. También se vuelve a programar al encender el teléfono o actualizar la app. */
class Recordatorio : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val hora = c.getSharedPreferences(AJUSTES, Context.MODE_PRIVATE).getInt(HORA, -1)
        if (hora < 0) return
        programar(c, hora)
        if (i.action != ACCION) return

        val fin = goAsync()
        mostrar(c) { fin.finish() }
    }

    companion object {
        const val ACCION = "app.misgastos.avisos.RECORDAR"
        private const val AJUSTES = "ajustes"
        private const val HORA = "hora"

        fun mostrar(c: Context, alTerminar: () -> Unit) {
            val hecho = AtomicBoolean()
            fun terminar(dia: Dia?) {
                if (!hecho.compareAndSet(false, true)) return
                Avisador.resumir(c, dia?.let(::resumir))
                if (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY) Avisador.cuadrar(c, cuadre(dia))
                alTerminar()
            }
            Nube.leerDia(::terminar)
            Handler(Looper.getMainLooper()).postDelayed({ terminar(null) }, 8000) // sin conexión no se espera más
        }

        /** hora null lo apaga. */
        fun programar(c: Context, hora: Int?) {
            c.getSharedPreferences(AJUSTES, Context.MODE_PRIVATE).edit().putInt(HORA, hora ?: -1).commit()
            val alarma = c.getSystemService(AlarmManager::class.java)
            val aviso = PendingIntent.getBroadcast(c, 0, Intent(c, Recordatorio::class.java).setAction(ACCION), PendingIntent.FLAG_IMMUTABLE)
            alarma.cancel(aviso)
            if (hora == null) return
            val cuando = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, hora); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
                if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_MONTH, 1)
            }
            alarma.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando.timeInMillis, aviso)
        }
    }
}

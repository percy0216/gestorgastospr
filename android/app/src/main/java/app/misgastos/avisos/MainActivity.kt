package app.misgastos.avisos

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

private val TINTA = Color.parseColor("#F1F2FA")
private val SUAVE = Color.parseColor("#A3A7BF")
private val RELIEVE = Color.parseColor("#1F2132")
private val ENLACE = Color.parseColor("#A5ADFF")
private val ALERTA = Color.parseColor("#FF8F8A")

class MainActivity : Activity() {
    private lateinit var hoja: LinearLayout
    private val yo by lazy { ComponentName(this, Escucha::class.java) }

    override fun onCreate(estado: Bundle?) {
        super.onCreate(estado)
        hoja = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(20), dp(20), dp(32)) }
        setContentView(ScrollView(this).apply {
            addView(hoja)
            if (Build.VERSION.SDK_INT >= 30) setOnApplyWindowInsetsListener { v, i ->
                val b = i.getInsets(WindowInsets.Type.systemBars())
                v.setPadding(0, b.top, 0, b.bottom)
                i
            }
        })
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
    }

    override fun onResume() {
        super.onResume()
        Escucha.alCambiar = { runOnUiThread(::pintar) }
        if (conPermiso() && !Escucha.conectada) NotificationListenerService.requestRebind(yo)
        Nube.enviarFaltantes(this)
        pintar()
    }

    override fun onPause() {
        Escucha.alCambiar = null
        super.onPause()
    }

    private fun conPermiso() = Settings.Secure.getString(contentResolver, "enabled_notification_listeners").orEmpty()
        .split(':').any { ComponentName.unflattenFromString(it) == yo }

    private fun pintar() {
        hoja.removeAllViews()
        val correo = Nube.correo
        val permiso = conPermiso()
        val libre = getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)
        texto("Mis gastos Avisos", 24f, negrita = true)
        when {
            correo == null || !permiso -> texto("Faltan pasos para empezar.", 16f, ALERTA)
            Escucha.conectada -> texto("Escuchando los avisos de tus bancos.", 16f, ENLACE)
            else -> texto("Conectando con Android…", 16f, SUAVE)
        }

        titulo("Preparación")
        fila("1. Tu cuenta", correo ?: "Entra con el mismo Google de Mis gastos.", correo != null) {
            if (correo == null) Nube.entrar(this) { error -> if (error != null) avisar("No se pudo entrar: $error"); pintar() }
            else Nube.salir(this, ::pintar)
        }
        fila("2. Leer notificaciones", if (permiso) "Permitido. Solo mira las de Yape, BBVA, BCP e Interbank." else "Toca y activa Mis gastos Avisos.", permiso) {
            abrir(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        fila("3. Funcionar en segundo plano", if (libre) "Sin restricción de batería." else "Quita el ahorro de batería a esta app.", libre) {
            @SuppressLint("BatteryLife") // sin esto el teléfono la cierra y se pierden pagos
            val pedido = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
            abrir(pedido)
        }
        if (Build.MANUFACTURER.equals("xiaomi", true)) fila("4. Inicio automático", "Actívalo para esta app. Xiaomi no deja comprobarlo desde aquí.", null) {
            abrir(Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"))
        }

        val entradas = Registro(this).lista()
        titulo("Detectado")
        if (entradas.isEmpty()) texto("Aún no hay nada. Haz un pago y aparecerá aquí.", 15f, SUAVE)
        for (e in entradas.take(100)) fila(
            when (e.tipo) {
                Tipo.PAGO -> "Pagaste ${soles(e.monto)}"
                Tipo.RECIBIDO -> "Recibiste ${soles(e.monto)}"
                Tipo.DESCONOCIDO -> "No lo entendí: ${soles(e.monto)}"
            },
            listOf(e.persona.ifEmpty { e.texto }, "${e.origen}, ${e.fecha.replace('T', ' ')}", if (e.tipo == Tipo.PAGO) (if (e.enviado) "En Por confirmar" else "Pendiente de enviar") else "").filter { it.isNotEmpty() }.joinToString("\n"),
            null, null,
        )
        if (entradas.isNotEmpty()) fila("Copiar registro", "Para revisar qué detectó y qué no.", null) {
            val t = entradas.joinToString("\n") { "${it.fecha} ${it.origen} ${it.tipo} ${soles(it.monto)} ${it.persona}${it.texto}" }
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("registro", t))
            avisar("Registro copiado")
        }
    }

    private fun abrir(i: Intent) = try {
        startActivity(i)
    } catch (e: ActivityNotFoundException) {
        ajustesDeLaApp()
    } catch (e: SecurityException) {
        ajustesDeLaApp()
    }

    private fun ajustesDeLaApp() = startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    private fun avisar(t: String) = Toast.makeText(this, t, Toast.LENGTH_LONG).show()
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    private fun titulo(t: String) = texto(t, 18f, negrita = true, arriba = 28)

    private fun texto(t: String, tam: Float, color: Int = TINTA, negrita: Boolean = false, arriba: Int = 4, en: LinearLayout = hoja) = en.addView(
        TextView(this).apply {
            text = t; textSize = tam; setTextColor(color)
            if (negrita) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        },
        LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(arriba) },
    )

    private fun fila(nombre: String, detalle: String, listo: Boolean?, tocar: (() -> Unit)?) {
        val caja = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            minimumHeight = dp(64)
            setPadding(dp(16), dp(12), dp(16), dp(12))
            background = GradientDrawable().apply { cornerRadius = dp(16).toFloat(); setColor(RELIEVE) }
            if (tocar != null) setOnClickListener { _: View -> tocar() }
        }
        texto(if (listo == true) "✓ $nombre" else nombre, 16f, if (tocar == null || listo == true) TINTA else ENLACE, negrita = true, arriba = 0, en = caja)
        texto(detalle, 14f, SUAVE, en = caja)
        hoja.addView(caja, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10) })
    }
}

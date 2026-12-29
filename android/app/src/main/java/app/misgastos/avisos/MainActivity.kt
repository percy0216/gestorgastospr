package app.misgastos.avisos

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG
import android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.PowerManager
import android.provider.MediaStore
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.window.OnBackInvokedDispatcher
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import org.json.JSONArray
import org.json.JSONObject

private const val ORIGEN = "https://appassets.androidplatform.net"
const val EXTRA_HASH = "hash"
const val EXTRA_CAPTURA = "captura"
private const val ELEGIR_IMAGEN = 1
private const val PEDIR_AVISOS = 2
private const val PEDIR_CAPTURAS = 3

/** Muestra las pantallas web incluidas en la app y les presta lo que solo Android puede hacer (src/lib/nativo.ts). */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private val yo by lazy { ComponentName(this, Escucha::class.java) }
    private var canal: JavaScriptReplyProxy? = null
    private var elegida: ValueCallback<Array<Uri>>? = null
    private var alResponderPermiso: ((Boolean) -> Unit)? = null
    /** Imagen recibida con "Compartir". Se entrega una vez y no se guarda. */
    @Volatile private var compartida: Uri? = null

    @SuppressLint("SetJavaScriptEnabled") // solo carga las pantallas incluidas en la app
    override fun onCreate(estado: Bundle?) {
        super.onCreate(estado)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.marca))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = Cliente()
            webChromeClient = Selector()
        }
        // El puente solo existe para las pantallas propias, no para otras páginas.
        WebViewCompat.addWebMessageListener(web, "MisGastos", setOf(ORIGEN)) { _, mensaje, _, principal, respuesta ->
            if (principal) {
                canal = respuesta
                atender(JSONObject(mensaje.data ?: "{}"), respuesta)
            }
        }
        armarVentana()
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, ::atras)
        web.loadUrl("$ORIGEN/index.html" + if (estado == null) hashDe(intent) ?: "" else "")
    }

    /** Deja libres las barras del sistema y el teclado, con los colores de la pantalla. */
    private fun armarVentana() {
        val arriba = View(this).apply { setBackgroundColor(getColor(R.color.marca)) }
        val abajo = View(this).apply { setBackgroundColor(getColor(R.color.hoja)) }
        val caja = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(arriba, LinearLayout.LayoutParams(-1, 0))
            addView(web, LinearLayout.LayoutParams(-1, 0, 1f))
            addView(abajo, LinearLayout.LayoutParams(-1, 0))
        }
        caja.setOnApplyWindowInsetsListener { _, i ->
            val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            arriba.layoutParams = arriba.layoutParams.apply { height = b.top }
            abajo.layoutParams = abajo.layoutParams.apply { height = b.bottom }
            WindowInsets.CONSUMED
        }
        window.setDecorFitsSystemWindows(false)
        setContentView(caja)
        val claro = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK != Configuration.UI_MODE_NIGHT_YES
        val barra = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
        window.insetsController?.setSystemBarsAppearance(if (claro) barra else 0, barra)
    }

    override fun onNewIntent(nuevo: Intent) {
        super.onNewIntent(nuevo)
        hashDe(nuevo)?.let { emitir(JSONObject().put("evento", "abrir").put("hash", it)) }
    }

    /** Pantalla que pide un aviso tocado o una imagen compartida. */
    private fun hashDe(i: Intent): String? {
        val captura = i.getLongExtra(EXTRA_CAPTURA, -1)
        if (captura >= 0) {
            compartida = Capturas.uri(captura)
            return "#/compartido"
        }
        if (i.action != Intent.ACTION_SEND) return i.getStringExtra(EXTRA_HASH)
        @Suppress("DEPRECATION")
        compartida = i.getParcelableExtra(Intent.EXTRA_STREAM) ?: return null
        return "#/compartido"
    }

    override fun onResume() {
        super.onResume()
        if (conPermiso() && !Escucha.conectada) NotificationListenerService.requestRebind(yo)
        Escucha.alCambiar = { runOnUiThread(::avisarCambio) }
        Nube.enviarFaltantes(this)
        Capturas.revisar(this)
        avisarCambio()
    }

    override fun onPause() {
        Escucha.alCambiar = null
        super.onPause()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    @Deprecated("Solo para Android 12 y anteriores")
    override fun onBackPressed() = atras()

    private fun atras() {
        val hash = Uri.parse(web.url ?: "").fragment.orEmpty()
        if (hash.isEmpty() || hash == "/" || !web.canGoBack()) moveTaskToBack(true) else web.goBack()
    }

    // ---- Puente ----

    private fun emitir(m: JSONObject) { canal?.postMessage(m.toString()) }
    private fun avisarCambio() = emitir(JSONObject().put("evento", "cambio"))

    private fun atender(m: JSONObject, respuesta: JavaScriptReplyProxy) {
        val id = m.optInt("id")
        fun listo(valor: Any? = null) = respuesta.postMessage(JSONObject().put("id", id).put("valor", valor ?: JSONObject.NULL).toString())
        fun falla(error: String) = respuesta.postMessage(JSONObject().put("id", id).put("error", error).toString())
        try {
            when (m.getString("metodo")) {
                "entrar" -> Nube.entrar(this, ::listo, ::falla)
                "salir" -> Nube.salir(this) { listo() }
                "huellaDisponible" -> listo(getSystemService(BiometricManager::class.java).canAuthenticate(BIOMETRIC_STRONG or DEVICE_CREDENTIAL) == BiometricManager.BIOMETRIC_SUCCESS)
                "huella" -> pedirHuella({ listo() }, ::falla)
                "recordatorio" -> {
                    val hora = if (m.isNull("hora")) null else m.getInt("hora")
                    if (hora == null) { Recordatorio.programar(this, null); listo(true) }
                    else conPermisoDeAvisar { si -> if (si) Recordatorio.programar(this, hora); listo(si) }
                }
                "resumen" -> Recordatorio.mostrar(this) { listo() }
                "estado" -> listo(estadoBancos())
                "abrir" -> { abrirAjuste(m.getString("cual")); listo() }
                "guardar" -> { guardarEnDescargas(m.getString("nombre"), m.getString("texto")); listo() }
                "copiar" -> {
                    getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Mis gastos", m.getString("texto")))
                    listo()
                }
                else -> falla("desconocido")
            }
        } catch (e: Exception) {
            falla(e.message ?: e.javaClass.simpleName)
        }
    }

    private fun conPermiso() = Settings.Secure.getString(contentResolver, "enabled_notification_listeners").orEmpty()
        .split(':').any { ComponentName.unflattenFromString(it) == yo }

    private fun estadoBancos() = JSONObject()
        .put("permiso", conPermiso())
        .put("libre", getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName))
        .put("capturas", Capturas.conPermiso(this))
        .put("conectada", Escucha.conectada)
        .put("xiaomi", Build.MANUFACTURER.equals("xiaomi", true))
        .put("registro", JSONArray(Registro(this).lista().map { it.aJson() }))

    private fun pedirHuella(bien: () -> Unit, mal: (String) -> Unit) =
        BiometricPrompt.Builder(this).setTitle("Mis gastos").setSubtitle("Confirma que eres tú")
            .setAllowedAuthenticators(BIOMETRIC_STRONG or DEVICE_CREDENTIAL).build()
            .authenticate(CancellationSignal(), mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult?) = bien()
                override fun onAuthenticationError(codigo: Int, texto: CharSequence?) = mal("huella")
            })

    private fun conPermisoDeAvisar(alSaber: (Boolean) -> Unit) {
        if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return alSaber(true)
        alResponderPermiso = alSaber
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), PEDIR_AVISOS)
    }

    override fun onRequestPermissionsResult(codigo: Int, permisos: Array<out String>, r: IntArray) {
        super.onRequestPermissionsResult(codigo, permisos, r)
        if (codigo == PEDIR_CAPTURAS) {
            // Si ya se negó antes, Android no vuelve a preguntar: se cambia en los ajustes de la app.
            if (!Capturas.conPermiso(this) && !shouldShowRequestPermissionRationale(Capturas.permisos[0])) abrirAjuste("app")
            return avisarCambio()
        }
        if (codigo != PEDIR_AVISOS) return
        alResponderPermiso?.invoke(r.firstOrNull() == PackageManager.PERMISSION_GRANTED)
        alResponderPermiso = null
    }

    private fun abrirAjuste(cual: String) {
        if (cual == "capturas" && !Capturas.conPermiso(this)) return requestPermissions(Capturas.permisos, PEDIR_CAPTURAS)
        val app = Uri.parse("package:$packageName")
        @SuppressLint("BatteryLife") // sin esto el teléfono la cierra y se pierden pagos
        val i = when (cual) {
            "notificaciones" -> Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
            "bateria" -> Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, app)
            "capturas", "app" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
            else -> Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")
        }
        val respaldo = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
        try {
            startActivity(i)
        } catch (e: ActivityNotFoundException) {
            startActivity(respaldo)
        } catch (e: SecurityException) {
            startActivity(respaldo)
        }
    }

    private fun guardarEnDescargas(nombre: String, texto: String) {
        val datos = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, nombre)
            put(MediaStore.Downloads.MIME_TYPE, "text/csv")
        }
        val uri = checkNotNull(contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, datos))
        checkNotNull(contentResolver.openOutputStream(uri)).use { it.write(texto.toByteArray()) }
    }

    // ---- Página ----

    private inner class Cliente : WebViewClient() {
        private val archivos = WebViewAssetLoader.Builder()
            .addPathHandler("/nativo/") { ruta -> if (ruta == "compartido") entregarCompartida() else null }
            .addPathHandler("/", object : WebViewAssetLoader.PathHandler {
                private val base = WebViewAssetLoader.AssetsPathHandler(this@MainActivity)
                override fun handle(ruta: String) = base.handle("web/$ruta")
            })
            .build()

        override fun shouldInterceptRequest(v: WebView, p: WebResourceRequest) = archivos.shouldInterceptRequest(p.url)

        override fun shouldOverrideUrlLoading(v: WebView, p: WebResourceRequest): Boolean {
            if (p.url.toString().startsWith("$ORIGEN/")) return false
            try { startActivity(Intent(Intent.ACTION_VIEW, p.url)) } catch (_: ActivityNotFoundException) {}
            return true
        }
    }

    private fun entregarCompartida(): WebResourceResponse {
        val uri = compartida
        compartida = null
        val datos = try { uri?.let(contentResolver::openInputStream) } catch (e: Exception) { null }
        return if (datos == null) WebResourceResponse("text/plain", null, 204, "Sin imagen", emptyMap(), "".byteInputStream())
        else WebResourceResponse(contentResolver.getType(uri!!) ?: "image/*", null, 200, "OK", mapOf("Cache-Control" to "no-store"), datos)
    }

    private inner class Selector : WebChromeClient() {
        override fun onShowFileChooser(v: WebView, alElegir: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            elegida?.onReceiveValue(null)
            elegida = alElegir
            @Suppress("DEPRECATION")
            startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), ELEGIR_IMAGEN)
            return true
        }
    }

    @Deprecated("La alternativa exige otra librería")
    override fun onActivityResult(codigo: Int, resultado: Int, datos: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(codigo, resultado, datos)
        if (codigo != ELEGIR_IMAGEN) return
        elegida?.onReceiveValue(datos?.data?.let { arrayOf(it) })
        elegida = null
    }
}

package app.misgastos.avisos

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.provider.MediaStore
import android.util.Log

/**
 * Yape no avisa cuando pagas. Al guardar una captura suya, ofrece registrarla.
 * Se reconoce por el nombre del archivo, donde Xiaomi escribe la app; ninguna otra imagen se abre.
 */
object Capturas {
    private const val ULTIMA = "ultima"
    private val IMAGENES: Uri = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    private var vigia: ContentObserver? = null

    val permisos: Array<String> = when {
        // Con el segundo, Android distingue "permitir todo" de elegir solo algunas fotos, que aquí no sirve.
        Build.VERSION.SDK_INT >= 34 -> arrayOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)
        Build.VERSION.SDK_INT >= 33 -> arrayOf(Manifest.permission.READ_MEDIA_IMAGES)
        else -> arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
    }

    fun conPermiso(c: Context) = c.checkSelfPermission(permisos[0]) == PackageManager.PERMISSION_GRANTED

    fun uri(id: Long): Uri = ContentUris.withAppendedId(IMAGENES, id)

    /** Lo sostiene Escucha, que Android mantiene viva. */
    @Synchronized fun vigilar(contexto: Context) {
        if (vigia != null) return
        val c = contexto.applicationContext
        val hilo = HandlerThread("capturas").apply { start() }
        val nuevo = object : ContentObserver(Handler(hilo.looper)) {
            override fun onChange(propio: Boolean) = revisar(c)
        }
        c.contentResolver.registerContentObserver(IMAGENES, true, nuevo)
        vigia = nuevo
        Handler(hilo.looper).post { revisar(c) }
    }

    /** Avisa de las capturas de Yape que no se habían visto. La primera vez solo toma nota de dónde empezar. */
    @Synchronized fun revisar(c: Context) {
        if (!conPermiso(c)) return
        val prefs = c.getSharedPreferences("capturas", Context.MODE_PRIVATE)
        try {
            val vista = prefs.getLong(ULTIMA, -1)
            if (vista < 0) return prefs.edit().putLong(ULTIMA, buscar(c, "1", emptyArray()).maxOrNull() ?: 0).apply()
            val ayer = System.currentTimeMillis() / 1000 - 86_400
            val nuevas = buscar(
                c, "${MediaStore.Images.Media._ID} > ? AND ${MediaStore.Images.Media.DATE_MODIFIED} > ? AND ${MediaStore.Images.Media.DISPLAY_NAME} LIKE ?",
                arrayOf("$vista", "$ayer", "%com.bcp.innovacxion.yapeapp%"),
            )
            if (nuevas.isEmpty()) return
            prefs.edit().putLong(ULTIMA, nuevas.max()).commit()
            nuevas.forEach { Avisador.captura(c, it) }
        } catch (e: RuntimeException) {
            Log.w("Capturas", "No se pudieron revisar", e) // el permiso pudo quitarse a mitad
        }
    }

    private fun buscar(c: Context, donde: String, valores: Array<String>): List<Long> =
        c.contentResolver.query(IMAGENES, arrayOf(MediaStore.Images.Media._ID), donde, valores, null)?.use { q ->
            buildList { while (q.moveToNext()) add(q.getLong(0)) }
        }.orEmpty()
}

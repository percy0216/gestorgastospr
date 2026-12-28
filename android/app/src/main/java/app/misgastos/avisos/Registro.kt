package app.misgastos.avisos

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class Entrada(
    val id: String, val origen: String, val fecha: String, val tipo: Tipo, val monto: Long, val persona: String,
    /** Solo de los avisos que no se entendieron, para poder enseñarle a la app. */
    val texto: String, val enviado: Boolean,
) {
    fun aJson(): JSONObject = JSONObject().put("id", id).put("origen", origen).put("fecha", fecha).put("tipo", tipo.name)
        .put("monto", monto).put("persona", persona).put("texto", texto).put("enviado", enviado)
}

/** Lo detectado, guardado solo en este teléfono: sirve para comparar con lo que de verdad pagaste. */
class Registro(contexto: Context) {
    private val prefs = contexto.getSharedPreferences("registro", Context.MODE_PRIVATE)

    fun lista(): List<Entrada> = synchronized(CANDADO) {
        val a = JSONArray(prefs.getString("entradas", "[]"))
        List(a.length()) { i ->
            a.getJSONObject(i).run {
                Entrada(getString("id"), getString("origen"), getString("fecha"), Tipo.valueOf(getString("tipo")), getLong("monto"), getString("persona"), getString("texto"), getBoolean("enviado"))
            }
        }
    }

    /** false si ese aviso ya estaba anotado. */
    fun anotar(e: Entrada): Boolean = synchronized(CANDADO) {
        val previas = lista()
        if (previas.any { it.id == e.id }) return false
        guardar((listOf(e) + previas).take(300))
        true
    }

    fun marcarEnviado(id: String) = synchronized(CANDADO) { guardar(lista().map { if (it.id == id) it.copy(enviado = true) else it }) }

    private fun guardar(l: List<Entrada>) {
        val a = JSONArray()
        for (e in l) a.put(e.aJson())
        prefs.edit().putString("entradas", a.toString()).commit()
    }

    private companion object { val CANDADO = Any() }
}

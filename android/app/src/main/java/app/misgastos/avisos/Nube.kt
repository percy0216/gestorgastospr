package app.misgastos.avisos

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.gms.tasks.OnFailureListener
import com.google.android.gms.tasks.Tasks
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Source
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Deja lo detectado en el mismo "Por confirmar" que usa la web. */
object Nube {
    val correo: String? get() = FirebaseAuth.getInstance().currentUser?.email?.lowercase()

    /** Sin conexión, Firestore lo guarda y lo envía al volver la red. */
    fun enviar(c: Context, e: Entrada) {
        val app = c.applicationContext
        FirebaseFirestore.getInstance().collection("correos").document(correo ?: return).collection("pagos").document(e.id)
            .set(
                mapOf("fecha" to e.fecha, "monto" to e.monto, "destinatario" to e.persona, "operacion" to "", "origen" to e.origen, "nota" to "") +
                    if (e.tipo == Tipo.RECIBIDO) mapOf("tipo" to "ingreso") else emptyMap(),
            )
            .addOnSuccessListener {
                Registro(app).marcarEnviado(e.id)
                Escucha.alCambiar?.invoke()
            }
    }

    fun enviarFaltantes(c: Context) = Registro(c).lista().filter { it.tipo != Tipo.DESCONOCIDO && !it.enviado }.forEach { enviar(c, it) }

    /** Junta lo del día y entrega el resumen; null sin sesión o sin conexión, porque una copia vieja daría un monto falso. */
    fun resumenDeHoy(alSaber: (Texto?) -> Unit) {
        val usuario = FirebaseAuth.getInstance().currentUser
        val c = correo
        if (usuario == null || c == null) return alSaber(null)
        val bd = FirebaseFirestore.getInstance()
        val suyo = bd.collection("usuarios").document(usuario.uid)
        val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val fallo = OnFailureListener { Log.w("Nube", "Sin resumen", it); alSaber(null) }

        suyo.collection("ajustes").document("saldo").get(Source.SERVER).addOnSuccessListener { d ->
            val saldo = if (d.exists()) Saldo(d.getLong("monto") ?: 0, d.getString("fecha").orEmpty(), d.getLong("creado") ?: 0) else null
            val desde = minOf(hoy, saldo?.fecha ?: hoy)
            fun leer(nombre: String) = suyo.collection(nombre).whereGreaterThanOrEqualTo("fecha", desde).get(Source.SERVER)
            val gastos = leer("gastos")
            val ingresos = leer("ingresos")
            val buzon = bd.collection("correos").document(c).collection("pagos").get(Source.SERVER)
            Tasks.whenAll(gastos, ingresos, buzon).addOnSuccessListener {
                val movs = gastos.result.map { mov(it, ingreso = false, porConfirmar = false) } +
                    ingresos.result.map { mov(it, ingreso = true, porConfirmar = false) } +
                    buzon.result.map { mov(it, ingreso = it.getString("tipo") == "ingreso", porConfirmar = true) }
                alSaber(resumir(hoy, movs, saldo))
            }.addOnFailureListener(fallo)
        }.addOnFailureListener(fallo)
    }

    private fun mov(d: DocumentSnapshot, ingreso: Boolean, porConfirmar: Boolean) = Mov(
        d.id, d.getString("fecha").orEmpty(), d.getLong("monto") ?: 0, d.getString("origen").orEmpty(), d.getString("operacion").orEmpty(),
        d.getLong("creado") ?: 0, ingreso, porConfirmar,
    )

    /** Entrega el token de Google para que las pantallas abran la misma sesión. */
    fun entrar(a: Activity, bien: (token: String) -> Unit, mal: (error: String) -> Unit) {
        val pedido = GetCredentialRequest.Builder().addCredentialOption(GetSignInWithGoogleOption.Builder(CLIENTE_WEB).build()).build()
        CredentialManager.create(a).getCredentialAsync(a, pedido, null, a.mainExecutor, object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
            override fun onError(e: GetCredentialException) {
                Log.w("Nube", "No se pudo entrar", e)
                mal(if (e is GetCredentialCancellationException) "cancelled-popup" else e.type)
            }
            override fun onResult(result: GetCredentialResponse) {
                val token = GoogleIdTokenCredential.createFrom(result.credential.data).idToken
                FirebaseAuth.getInstance().signInWithCredential(GoogleAuthProvider.getCredential(token, null))
                    .addOnSuccessListener { enviarFaltantes(a); bien(token) }
                    .addOnFailureListener { mal(if (it is FirebaseNetworkException) "auth/network-request-failed" else it.message ?: "auth") }
            }
        })
    }

    fun salir(a: Activity, alTerminar: () -> Unit) {
        FirebaseAuth.getInstance().signOut()
        CredentialManager.create(a).clearCredentialStateAsync(ClearCredentialStateRequest(), null, a.mainExecutor, object : CredentialManagerCallback<Void?, ClearCredentialException> {
            override fun onError(e: ClearCredentialException) = alTerminar()
            override fun onResult(result: Void?) = alTerminar()
        })
    }
}

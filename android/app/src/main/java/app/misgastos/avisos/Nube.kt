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
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FirebaseFirestore

/** Deja los pagos en el mismo "Por confirmar" que usa la web. */
object Nube {
    val correo: String? get() = FirebaseAuth.getInstance().currentUser?.email?.lowercase()

    /** Sin conexión, Firestore lo guarda y lo envía al volver la red. */
    fun enviar(c: Context, e: Entrada) {
        val app = c.applicationContext
        FirebaseFirestore.getInstance().collection("correos").document(correo ?: return).collection("pagos").document(e.id)
            .set(mapOf("fecha" to e.fecha, "monto" to e.monto, "destinatario" to e.persona, "operacion" to "", "origen" to e.origen, "nota" to ""))
            .addOnSuccessListener {
                Registro(app).marcarEnviado(e.id)
                Escucha.alCambiar?.invoke()
            }
    }

    fun enviarFaltantes(c: Context) = Registro(c).lista().filter { it.tipo == Tipo.PAGO && !it.enviado }.forEach { enviar(c, it) }

    fun hayPorConfirmar(alSaber: (Boolean) -> Unit) {
        val c = correo ?: return alSaber(false)
        FirebaseFirestore.getInstance().collection("correos").document(c).collection("pagos").limit(1).get()
            .addOnSuccessListener { alSaber(!it.isEmpty) }.addOnFailureListener { alSaber(false) }
    }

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

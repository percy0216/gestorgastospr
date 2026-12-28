package app.misgastos.avisos

import android.app.Application
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        // Identifican el proyecto y son públicos por diseño, igual que en la web. Protegen los datos la sesión y firestore.rules.
        FirebaseApp.initializeApp(
            this,
            FirebaseOptions.Builder().setProjectId("mis-gastos-percy").setApplicationId(ID_APP).setApiKey(CLAVE_API).build(),
        )
        Avisador.crearCanales(this)
    }
}

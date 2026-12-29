plugins { id("com.android.application") }

android {
    namespace = "app.misgastos.avisos"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.misgastos.avisos"
        minSdk = 30
        targetSdk = 36
        versionCode = 4
        versionName = "0.4"
        buildConfigField("String", "FUENTE_EXTRA", "\"\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        // La que se instala en el teléfono. La firma es la registrada en Firebase para entrar con Google.
        release { signingConfig = signingConfigs.getByName("debug") }
        // Solo para el emulador: acepta avisos enviados con "adb shell cmd notification post".
        create("prueba") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".prueba"
            matchingFallbacks += "debug"
            buildConfigField("String", "FUENTE_EXTRA", "\"com.android.shell\"")
        }
    }
    // -Ppantallas=carpeta: la variante de prueba usa otras pantallas, con una sesión simulada.
    providers.gradleProperty("pantallas").orNull?.let { sourceSets.getByName("prueba").assets.directories.add(it) }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:35.3.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("androidx.credentials:credentials:1.6.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
    testImplementation("junit:junit:4.13.2")
}

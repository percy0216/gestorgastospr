plugins { id("com.android.application") }

android {
    namespace = "app.misgastos.avisos"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.misgastos.avisos"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
        buildConfigField("String", "FUENTE_EXTRA", "\"\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        // Solo para el emulador: acepta avisos enviados con "adb shell cmd notification post".
        create("prueba") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".prueba"
            matchingFallbacks += "debug"
            buildConfigField("String", "FUENTE_EXTRA", "\"com.android.shell\"")
        }
    }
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
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
    testImplementation("junit:junit:4.13.2")
}

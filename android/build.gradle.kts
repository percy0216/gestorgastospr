// Las librerías de Google piden un Kotlin más nuevo que el que trae el plugin de Android.
buildscript {
    repositories { google(); mavenCentral() }
    dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.21") }
}

plugins { id("com.android.application") version "9.5.3" apply false }

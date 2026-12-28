# Mis gastos Avisos (Android)

Lee las notificaciones de Yape, BBVA, BCP e Interbank y deja los pagos en "Por confirmar" de la web.
Lo que recibes y lo que no entiende queda solo en el teléfono.

- Compilar: JDK 21, y luego `gradlew assembleDebug`. El instalador sale en `app/build/outputs/apk/debug`.
- Probar la lectura: `gradlew testDebugUnitTest`. Los textos de cada banco están en `Lector.kt`.
- La variante `prueba` acepta avisos de `adb shell cmd notification post`, para el emulador.
- El inicio con Google depende de la firma `~/.android/debug.keystore` de esta computadora, registrada en Firebase.

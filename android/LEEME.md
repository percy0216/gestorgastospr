# Mis gastos para Android

La app completa: muestra las mismas pantallas de `src/`, incluidas dentro del instalador, y añade lo que solo Android puede hacer.

- `MainActivity.kt`: la ventana y el puente con las pantallas (`src/lib/nativo.ts`): entrar con Google, huella, compartir, descargas.
- `Escucha.kt` y `Lector.kt`: leen los avisos de Yape, BBVA, BCP e Interbank y dejan los pagos e ingresos en "Por confirmar".
  Lo que no se entiende queda solo en el teléfono.
- `Recordatorio.kt` y `Resumen.kt`: el resumen del día y el cuadre de los domingos.
- `Capturas.kt`: ofrece registrar las capturas de Yape, que no avisa cuando pagas.

## Compilar (JDK 21)

1. `npm run build:app`, en la carpeta principal, copia las pantallas a la app.
2. `gradlew testDebugUnitTest assembleRelease`, aquí. El instalador sale en `app/build/outputs/apk/release`.

Sube `versionCode` en cada entrega. La firma es `~/.android/debug.keystore` de esta computadora: guarda una copia, porque
sin ella no se puede actualizar la app instalada ni entrar con Google.

La variante `prueba` es para el emulador: acepta avisos de `adb shell cmd notification post`.

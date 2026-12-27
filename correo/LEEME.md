# Pagos desde el correo

Lee los avisos de BBVA y BCP en Gmail, los deja en la app como "por confirmar" y envía los recordatorios al teléfono.
Para recibirlos, activa primero **Recordatorios** en la app, al final de Inicio.

1. Entra a <https://script.google.com> con la cuenta de Gmail donde llegan los avisos y crea un **Proyecto nuevo**.
2. Borra lo que haya en `Código.gs` y pega el contenido de `Codigo.gs`.
3. En **Configuración del proyecto** (engranaje), marca **Mostrar el archivo de manifiesto "appsscript.json"**.
4. Vuelve al editor, abre `appsscript.json` y reemplázalo por el de esta carpeta. Guarda.
5. Arriba elige la función **instalar** y pulsa **Ejecutar**. Acepta los permisos: como el script es tuyo y Google no lo ha
   revisado, aparece un aviso; entra en **Configuración avanzada** y continúa.

El registro de abajo debe terminar en "Envié un aviso de prueba a 1 teléfono(s)".

- Esa cuenta debe tener acceso al proyecto de Firebase. Si entras a la app con otra, escríbela en `CORREO_APP`.
- Si el código cambia, reemplaza los dos archivos y ejecuta **instalar** otra vez.
- Para apagarlo, borra los activadores en la sección **Activadores** (reloj).

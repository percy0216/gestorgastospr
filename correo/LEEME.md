# Pagos desde el correo

Lee los avisos de BBVA y BCP en Gmail y los deja en la app como "por confirmar".

1. Entra a <https://script.google.com> con la cuenta de Gmail donde llegan los avisos y crea un **Proyecto nuevo**.
2. Borra lo que haya en `Código.gs` y pega el contenido de `Codigo.gs`.
3. En **Configuración del proyecto** (engranaje), marca **Mostrar el archivo de manifiesto "appsscript.json"**.
4. Vuelve al editor, abre `appsscript.json` y reemplázalo por el de esta carpeta. Guarda.
5. Arriba elige la función **instalar** y pulsa **Ejecutar**. Acepta los permisos: como el script es tuyo y Google no lo ha
   revisado, aparece un aviso; entra en **Configuración avanzada** y continúa.

El registro de abajo debe terminar en "Listo: revisaré tu correo cada 10 minutos".

- Esa cuenta debe tener acceso al proyecto de Firebase. Si entras a la app con otra, escríbela en `CORREO_APP`.
- Para apagarlo, borra el activador en la sección **Activadores** (reloj).

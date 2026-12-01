# Directrices de Testing

Develop aplica estos criterios antes de entregar cada cambio. Testing reproduce los recorridos y devuelve cada fallo con el entorno, los pasos, el resultado observado y el esperado. Una corrección vuelve a Testing para repetir el caso y su regresión.

## Experiencia de uso

- En 1440 × 900 y 390 × 844 se puede abrir el panel, consultar una clase, reservar, consultar la reserva y cancelarla. La página carece de desbordamiento horizontal y los controles principales siguen accesibles en móvil.
- La interfaz muestra estados de carga, error y vacío. Si Supabase falla, muestra un error accionable y permite volver a intentar cuando procede.
- El formulario identifica sus campos y errores en español. Se puede completar con teclado, el foco es visible y los botones comunican la acción. Los estados de reserva se distinguen también mediante texto.
- El precio y las plazas se interpretan antes de confirmar. Una cancelación pide confirmación y la pantalla refleja el resultado. Una acción fallida conserva el contexto suficiente para poder corregirla o reintentar.

## Datos y reglas de negocio

- Al reservar, el servidor valida clase existente, nombre tras recortar espacios y número entero de plazas dentro del rango admitido. Reproduce valores vacíos, tipos incorrectos, decimales y peticiones sin un cuerpo válido. Cada fallo debe devolver un estado HTTP coherente y dejar los datos intactos.
- Una reserva válida aparece tras recargar. Consumir todas las plazas deja el aforo en cero. Dos peticiones simultáneas que en conjunto superan el aforo dejan confirmadas únicamente las plazas disponibles. Verifica esta última regla con la migración aplicada en una base Postgres o Supabase de prueba.
- Cancelar libera las plazas. Repetir la misma cancelación conserva el resultado y el aforo. El identificador de una reserva de otro navegador no autoriza su lectura ni su cancelación.
- La sesión de demostración se genera en el servidor y su cookie usa `HttpOnly`, `SameSite` y `Secure` en producción. Los datos de reservas se limitan a esa sesión en cada ruta. Las respuestas de sesión evitan la caché compartida.
- El cliente usa la API de la app. Las credenciales de servidor viven en variables de entorno y permanecen fuera del repositorio, del HTML servido y de los recursos del navegador. La migración deniega acceso directo a datos y operaciones privadas a los roles públicos.

## Verificación y entrega

- Desde un checkout limpio con los requisitos del README, ejecuta `npm ci`, lint, comprobación de tipos, pruebas y compilación de producción con los comandos del proyecto. Registra el resultado real y el entorno.
- Ejecuta la API contra una base desechable con la migración aplicada. Prueba reserva, recarga, cancelación, concurrencia y dos sesiones independientes. Un doble de prueba puede cubrir la integración HTTP y sus errores, y se registra por separado de la prueba con base de datos.
- Repite el recorrido en un navegador de escritorio y en un viewport móvil. Comprueba el foco con teclado, el formulario, el estado vacío y la ausencia de desplazamiento lateral de la página.
- Abre el dominio de producción en una sesión privada sin autenticarte en el proveedor de despliegue. Debe cargar la aplicación y permitir completar una reserva y cancelarla con datos ficticios. Verifica también el enlace y el acceso al repositorio, los archivos de los tres agentes y la ausencia de credenciales e información de entrega privada.
- Un fallo que impida instalar, acceder, completar el recorrido o mantener la integridad o el aislamiento del dato bloquea la aprobación. Una comprobación pendiente queda registrada como pendiente con el motivo y el entorno requerido.

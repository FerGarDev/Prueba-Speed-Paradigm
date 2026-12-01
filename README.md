# Pista Norte

Panel de gestión de clases y reservas para una escuela de esquí ficticia. Desarrollado con Next.js, TypeScript y PostgreSQL en Supabase para la prueba técnica de Speed Paradigm.

## Recorrido de la demo

1. Abre el panel y elige una jornada o un nivel para consultar horarios, monitores, precios y plazas.
2. Pulsa **Reservar** en una clase, introduce un nombre ficticio y confirma el número de plazas.
3. Abre **Reservas** y recarga para comprobar que la reserva persiste. Cancélala y comprueba que las plazas vuelven a estar disponibles.

El catálogo contiene ocho clases ficticias del 19 al 21 de diciembre de 2026. La demo abre sin cuenta. Cada perfil de navegador tiene su propio espacio de reservas y aforo para que varias personas puedan probar todos los casos de forma independiente.

## Ejecutar en local

Para desarrollar en local necesitas Node.js 22.18 o posterior dentro de la versión 22, npm y un proyecto de [Supabase](https://supabase.com/) en el plan Free.

1. Crea un proyecto con la **Data API** habilitada. En **SQL Editor**, ejecuta una vez el contenido de [`supabase/migrations/20261201000100_pista_norte.sql`](supabase/migrations/20261201000100_pista_norte.sql). La migración crea las tablas, las funciones y el catálogo inicial en una transacción.
2. Copia [`.env.example`](.env.example) a `.env.local` y rellena las variables.

   | Variable | Valor |
   | --- | --- |
   | `SUPABASE_URL` | URL del proyecto Supabase, con el formato `https://<referencia>.supabase.co`. |
   | `SUPABASE_SECRET_KEY` | Clave de servidor `sb_secret_…` de **Settings → API Keys**. |

3. Ejecuta los comandos de instalación y arranque.

   ```sh
   npm ci
   npm run dev
   ```

4. Abre `http://localhost:3000`. Las variables se leen en el servidor. `.env.local` está excluido de Git.

## Publicar en producción

1. Importa el repositorio en [Vercel](https://vercel.com/) con el plan Hobby, preset Next.js y el directorio que contiene `package.json` como raíz del proyecto. Selecciona Node.js 22 en los ajustes de compilación.
2. Añade `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en **Settings → Environment Variables** para **Production**. Si las añadiste después del primer despliegue, vuelve a desplegar producción para aplicarlas.
3. En **Settings → Deployment Protection**, desactiva **Vercel Authentication** para este proyecto según el enunciado. En **Domains**, copia el dominio de producción del proyecto.
4. Abre ese dominio en una ventana de incógnito sin sesión iniciada en Vercel. Completa el recorrido de reservar, recargar y cancelar. Abre también el enlace de GitHub sin sesión si el repositorio es público.

Si Supabase pausa el proyecto por inactividad, restáuralo desde su panel y vuelve a comprobar la demo. [Protección de despliegues en Vercel](https://vercel.com/docs/deployment-protection) · [Pausa de proyectos Free en Supabase](https://supabase.com/docs/guides/platform/free-project-pausing) · [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

## Arquitectura

- El cliente usa rutas de Next.js para consultar el panel, crear reservas y cancelarlas. El servidor genera la sesión en una cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción. Las respuestas de la API evitan la caché compartida.
- PostgreSQL verifica el aforo y guarda la reserva en una transacción. Crear y cancelar usan el mismo bloqueo por clase y sesión. La clave de idempotencia permite reintentar un envío y recuperar la reserva creada. La cancelación libera plazas y se puede repetir.
- Las tablas tienen RLS y los roles públicos carecen de permisos. La clave de servidor permite leer los datos y llamar a las funciones de escritura. Cada consulta de reservas de la aplicación usa el identificador de sesión.
- Es una demo sin autenticación de equipo, cobros ni datos personales necesarios. La cabecera utiliza una imagen original generada para Pista Norte.

## Pruebas y agentes

```sh
npm run check
```

Ejecuta lint, comprobación de tipos, pruebas y compilación. Para lanzar las pruebas de integración HTTP, apunta `PISTA_TEST_URL` a una instancia activa con una base de pruebas. Usa PowerShell en Windows:

```powershell
$env:PISTA_TEST_URL = 'http://localhost:3000'
node --test tests/booking-api.integration.mjs
```

En shells Unix usa `PISTA_TEST_URL=http://localhost:3000 node --test tests/booking-api.integration.mjs`. La prueba de permisos SQL se ejecuta con `psql -v ON_ERROR_STOP=1 -f tests/database-security.integration.sql` conectado a una base desechable con la migración aplicada y un rol con permisos de administración. Para una prueba manual en navegador, sigue el recorrido inicial en escritorio y en móvil.

| Rol | Instrucciones |
| --- | --- |
| Orquestador | [`AGENTS.md`](AGENTS.md) |
| Develop | [`directrices/develop.md`](directrices/develop.md) · [Perfil de Codex](.codex/agents/develop.toml) |
| Testing | [`directrices/testing.md`](directrices/testing.md) · [Perfil de Codex](.codex/agents/testing.toml) |

[`directrices/validacion.md`](directrices/validacion.md) recoge los casos ejecutados, los hallazgos que Testing devolvió a Develop y el resultado de repetirlos.

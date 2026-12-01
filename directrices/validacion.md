# Validación de Pista Norte

Testing revisó la API, la migración y el panel con casos independientes del desarrollo. La pasada final usó Node.js 22.23.5 y `next start` sobre una copia limpia del proyecto. La base local desechable fue PostgreSQL 18.2 con la migración del repositorio. La aplicación accedió a ella mediante una fachada REST local compatible con el contrato usado en Supabase.

## Iteraciones con Develop

| Hallazgo | Evidencia y corrección | Resultado |
| --- | --- | --- |
| T-01 · P2 · Límite del identificador de clase | PostgreSQL aceptaba identificadores de 64 caracteres. La validación HTTP aceptaba hasta 63. Develop igualó ambos límites. | Cerrado. Una clase temporal de 64 caracteres devolvió HTTP 201 al reservar en la base desechable. |
| T-02 · P2 · Modificación de las instrucciones del orquestador | Al iniciar Next.js en desarrollo se añadía un bloque generado a `AGENTS.md`. Develop desactivó esta generación en `next.config.ts`. | Cerrado. Se reinició Next.js dos veces y el archivo quedó con las instrucciones del orquestador. |
| T-03 · P2 · Marcado de los indicadores | Axe detectó `definition-list` y `dlitem` por la estructura de los indicadores. Develop agrupó cada término y descripción con HTML válido. | Cerrado. Axe no detectó incidencias tras repetir la revisión del panel y el formulario en ambos tamaños. |

## Comprobaciones

| Comprobación | Resultado |
| --- | --- |
| `npm test` | Pasaron 4 pruebas unitarias de aforo, jornadas y formato con Node.js 22.23.5. |
| `node --test tests/booking-api.integration.mjs` | Pasaron todos los casos en desarrollo y con `next start`. Se verificaron datos inválidos, persistencia, aislamiento, aforo concurrente, cancelación, idempotencia y cookie `Secure` en la compilación de producción. |
| `tests/database-security.integration.sql` | Pasó en PostgreSQL 18.2 mediante `psql -v ON_ERROR_STOP=1`. Comprueba RLS, permisos de roles y ejecución de las operaciones con `service_role`. Revierte los cambios. |
| Navegador | En sesiones nuevas de Chrome 158 a 1440 × 900 y 390 × 844, funcionaron los filtros, el formulario, la confirmación, la recarga y la cancelación, sin desbordamiento horizontal. En escritorio se abrió el formulario con teclado y `Esc` devolvió el foco al control de origen. Axe no detectó incidencias en las reglas WCAG 2.0 y 2.1 A/AA evaluadas. |
| Recuperación del panel | Ante una respuesta HTTP 503 simulada, el panel mostró el error, desactivó la reserva y recuperó el catálogo al pulsar «Reintentar» tras restablecer la API. |
| Instalación y compilación | `npm ci` y `npm run check` terminaron correctamente en una copia limpia. Se ejecutaron lint, comprobación de tipos, pruebas y compilación. |
| Dependencias de producción | `npm audit --omit=dev` informó de 0 vulnerabilidades conocidas. |
| Entorno de producción público | Pendiente de disponer de un dominio de producción y un proyecto Supabase alojado. |

## Publicación del repositorio

| Comprobación | Resultado |
| --- | --- |
| Acceso al destino GitHub | Pendiente. El repositorio local inicial no tenía remotos configurados. `git ls-remote https://github.com/FerGarDev/Prueba-Speed-Paradigm.git HEAD` no pudo conectar con `127.0.0.1:9` mediante el proxy configurado (`Couldn't connect to server`). No se pudo confirmar la existencia, el contenido ni los permisos del repositorio remoto; se requiere conectividad HTTPS funcional y repetir la comprobación. |
| Alcance Git local | El directorio del proyecto está bajo `C:/Users/FernandoGarciaGarcía/.git` (prefijo `Documents/Codex/2026-12-01/vale/outputs/pista-norte/`). La publicación queda pendiente de aislar el repositorio para impedir que entren archivos fuera del proyecto. No se ejecutaron `git add`, `commit` ni `push`. |
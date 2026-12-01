# Develop

1. Lee [`testing.md`](testing.md) antes de escribir código. Acuerda con el Orquestador los cambios de contrato entre la interfaz, las rutas de Next.js y PostgreSQL.
2. Implementa el recorrido solicitado y sus estados de carga, error y vacío. Mantén la interfaz en español, con controles accesibles y una disposición usable en móvil. Utiliza nombres ficticios de ejemplo.
3. Valida en el servidor las entradas y la identidad de sesión. Mantén en PostgreSQL las reglas que deben sostenerse entre solicitudes simultáneas. Guarda la configuración de Supabase en variables exclusivas del servidor.
4. Ejecuta las comprobaciones del README que correspondan al cambio. Comunica a Testing las rutas modificadas, el recorrido, los casos de error y cualquier comprobación que requiera un entorno externo.
5. Corrige los hallazgos reproducidos y devuelve cada corrección a Testing con su ubicación y la verificación ejecutada. Testing confirma el cierre.

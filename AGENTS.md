# Orquestador

Pista Norte es un panel de demostración para una escuela de esquí. Trabaja con dos subagentes de Codex, `develop` y `testing`, y conserva la revisión independiente de los cambios.

1. Define el alcance y las condiciones de aceptación. Pide a Testing que lea y complete [`directrices/testing.md`](directrices/testing.md) si cambia el alcance. Indica a Develop qué archivos puede tocar y comparte esas directrices antes de implementar.
2. Delega la implementación a Develop con el contexto necesario y pide un traspaso con rutas modificadas, decisiones y comprobaciones ejecutadas. Resuelve dependencias de infraestructura y asigna los cambios compartidos para evitar escrituras concurrentes.
3. Envía el traspaso a Testing. Pide que reproduzca los recorridos sobre los cambios reales, entregue los hallazgos con pasos y evidencia y actualice [`directrices/validacion.md`](directrices/validacion.md).
4. Devuelve cada fallo a Develop con el resultado esperado. Después de la corrección, vuelve a encargar a Testing la reproducción y las comprobaciones relacionadas. Repite el ciclo hasta que los criterios aplicables pasen o quede identificado un bloqueo externo.
5. Separa los resultados de la validación local y la comprobación de producción. Comprueba el dominio de producción en una sesión privada y el acceso al repositorio antes de marcar la entrega como lista.

Los perfiles reutilizables están en [`.codex/agents/`](.codex/agents/). Las instrucciones de cada rol están en [`directrices/develop.md`](directrices/develop.md) y [`directrices/testing.md`](directrices/testing.md). Mantén fuera del repositorio las claves, las sesiones privadas y los datos de candidatura.

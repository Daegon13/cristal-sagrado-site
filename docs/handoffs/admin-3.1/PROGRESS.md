# Registro persistente de Admin 3.1

**Rama:** `feat/admin-3.1-professional-polish`

**Base:** `054186b6c1b7a8976db406021ced777d626af01c`

**Estado del handoff:** transferencia cancelada; implementación local en curso.

**Última observación de producción:** 2026-12-07; manifiesto v2 con 52 IDs y escrituras CMS habilitadas. Revalidar solo en lectura si es necesario.
**Gate personal:** `PASS_LUCIA_ACCEPTANCE = PENDIENTE`.

Codex Cloud debe actualizar una fila al iniciar y cerrar cada tarea. En `Commit`, usar SHA real; en `Evidencia`, ruta o enlace; en `Pruebas`, comando, resultado y fecha. Registrar decisiones y bloqueos en las secciones inferiores. No marcar PASS por una intención o una captura sola.

| Tarea | Estado | Commit | Evidencia | Pruebas realizadas | Bloqueos | Próximo paso |
| --- | --- | --- | --- | --- | --- | --- |
| P01 Auditoría y línea base | PARCIAL | — | `baseline/` parcial | `npm test` 70/70 con LF y Node 22.19.0 | faltan dashboard/lista escritorio actuales | completar baseline demo |
| P02 Sistema de diseño | TODO | — | — | — | — | definir tokens y contraste |
| P03 Encabezado y navegación | TODO | — | — | — | — | después de P02 |
| P04 Listado de trabajos | TODO | — | — | — | — | después de P02–P03 |
| P05 Buscadores y filtros | TODO | — | — | — | — | después de P04 |
| P06 Editor de trabajos | TODO | — | — | — | — | después de P02/P04 |
| P07 Botones y barra | TODO | — | — | — | — | después de P06 |
| P08 Vista previa | TODO | — | — | — | — | después de P06–P07 |
| P09 Estados y notificaciones | TODO | — | — | — | — | después de P07–P08 |
| P10 Responsive y accesibilidad | TODO | — | — | — | — | después de P03–P09 |
| P11 Regresión funcional | TODO | — | — | — | QA browser fija 8080 para escrituras, demo usa 18080 | adaptar prueba y ejecutar en demo |
| P12 Pruebas visuales | TODO | — | — | — | anchos 375/480/1920 faltan en script actual | ampliar matriz y comparar |
| P13 Documentación final y PR | TODO | — | — | — | PR activa preview Pages | cerrar gates y abrir PR de revisión |

## Decisiones técnicas

- 2026-12-07: esta sesión prepara **solo** el handoff; las capturas proceden de cuenta demo o login vacío. No hay modificación del producto en el commit documental.
- 2026-12-07: el entorno Cloud debe usar `demo-cristal-catalog` y `?emulator=2`. El script browser QA completo requiere ajuste de puerto antes de ejecutar escrituras y afirmar regresión funcional.
- 2026-12-07: `core.autocrlf=true` causó el desajuste de bytes: CRLF SHA-256 `b164570fca072036e242063dc154e4bebad855bfb6bbd3d008ea8cc07ca6c9bd`; LF SHA-256 `f135837c794da7f8b66b767d8444d227516777bbf6e1d5dce449dce65ae1aab2` esperado. Con LF y Node 22.19.0: 70/70. La transferencia Cloud fue cancelada; la implementación continúa localmente.
- 2026-12-07: `REQUIREMENTS.md` conserva literalmente el encargo visual inicial. La orden posterior de preparar el handoff prevalece en esta sesión; la implementación corresponde a Codex Cloud.

## Bloqueos y limitaciones por resolver

- Completar capturas de dashboard y lista escritorio con una sesión demo nueva. No reutilizar perfiles ni credenciales de esta computadora.
- Mantener LF en el snapshot y volver a comprobar las pruebas de copy al cerrar el trabajo.
- La revisión personal de Lucía y una prueba física de teléfono no pueden inferirse de Chrome headless en Cloud.
- La prueba real completa de publicación/restauración del panel productivo permanece pendiente según `docs/ADMIN_3_PRODUCTION_REPORT_2026-12-07.md`; fuera del alcance de Cloud.

## Próximo paso remoto

Clonar/abrir la rama, leer `README.md` y `SAFETY_AND_CONSTRAINTS.md`, configurar el demo de `TESTING.md`, completar P01 y actualizar esta tabla antes de editar la interfaz.

# Admin 3.0 — auditoría del estado real

Fecha: 6 de diciembre de 2026. Rama local `feat/admin-3-visual-cms`, creada limpia desde `983330cfdc203c59cb06a63512d331efedeebe13` (hotfix de autenticación).

## Repositorio y publicación

| Superficie | Estado comprobado |
| --- | --- |
| `main` | `983330cfdc203c59cb06a63512d331efedeebe13` |
| `gh-pages` | `1a7d6396664f1f4dbdabb3881f65d5d8c6f10ed3`, generado desde ese `main` |
| Último push de Pages de ese commit | [Run 47609896623](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47609896623): correcto |
| Ejecución programada consultada | [Run 47655872581](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47655872581): omitida |
| Manifiesto de `gh-pages` | `snapshotVersion: 1`, 52 IDs, todas las versiones `0`, commit `983330c`, revisión `f49dc90b94ac42494497dbeca186a54d141a34890e33cc6fb332410dfc2d6ad5` |
| `CATALOG_CMS_ENABLED` | No se pudo leer directamente la variable de GitHub: la CLI local no tiene sesión. El cron omitido y la snapshot v1 demuestran que el CMS no está activo en el despliegue comprobado. |

El workflow de `main` construye y publica aunque no haya CMS. El cron solo entra cuando `CATALOG_CMS_ENABLED=1`; entonces consulta Firestore, compara la revisión y evita el build si no cambió el catálogo. La comparación anterior detectaba cambios en la lista activa por hash, pero el panel no distinguía bien un trabajo retirado. El manifiesto nuevo registra además IDs activos y la habilitación de escritura.

## Firebase real, solo lectura

- Proyecto confirmado: `casa-minndara`.
- `services`: 52 documentos totales, los mismos 52 IDs aprobados, sin extras.
- `serviceDrafts`: 0; `servicePaths`: 0; historiales `serviceHistory/{id}/versions`: 0 para los 52 IDs.
- Campos presentes en los 52 documentos: `active`, `category`, `description`, `duration`, `name`, `price`, `updatedAt`. Solo 18 tienen `order`. Ninguno contiene aún el esquema CMS v2.
- Diego y Lucía: cuentas habilitadas con claim booleano `admin: true`. La verificación de correo de Lucía sigue pendiente; no se modificó.
- Reglas desplegadas: SHA-256 `865daf02f231ae9bdaea857c8ed5075a1d946ee66a1f05f60e6582a6b8a22086`, distintas de `firestore.rules` local. La release cubre `settings` y `services`, no borradores, rutas ni historial; la política actual escribe por correo autenticado. No se desplegaron reglas.

Las lecturas de estructura y claims se ejecutaron con la sesión Firebase CLI autorizada; los respaldos y salidas detalladas están solo en `.local/admin-3-cutover/`. La lectura pública independiente de `services` está en `.local/catalog-migration/live-audit.json`. Ninguna de esas rutas se incorpora a Git o Pages.

## Diferencia editorial y fuente de corte

Se congeló [el catálogo aprobado](ADMIN_3_APPROVED_CATALOG.json) **antes** de construir CMS v2 localmente: snapshot v1 SHA-256 `f135837c794da7f8b66b767d8444d227516777bbf6e1d5dce449dce65ae1aab2`, overlay aprobado aplicado, 52 IDs y URLs. El manifiesto publicado señala el mismo commit fuente. La comparación de campos existentes con Firestore real halló 398 diferencias: seis familias de texto/arrays con 52 diferencias cada una, `slug` con 52 y `order` con 34. Nombre, precio y categoría coinciden en los 52.

El plan de reconciliación local contra el respaldo real de solo lectura propone 0 altas, 52 actualizaciones, 0 idénticos y 0 conflictos. El informe privado por campo está en `.local/catalog-migration/reconciliation.json`. El migrador de emulador aplicó 52/52, pasó una segunda ejecución idempotente y conservó IDs. No hubo migración de producción.

## Implementación y límites

- `admin/app.js` condicionaba escrituras y lectura de borradores a `emulatorMode`; la producción mostraba Firestore legacy mientras la web mostraba copy aprobado.
- `src/lib/public-services.js` aplica el overlay solo a v1; CMS v2 toma Firestore como fuente única para el HTML estático, sin volver a aplicar el overlay.
- `scripts/migrate-catalog.mjs` permanece limitado a emulador local `demo-*`. El ejecutor real separado usa Firebase Admin SDK, ADC, plan privado, reglas/claims, precondiciones y rollback conservador.
- El Admin ahora muestra la disponibilidad real de edición y desactiva escrituras cuando falta manifiesto CMS v2 habilitado. Firebase Rules sigue siendo la barrera de autorización efectiva.
- La sesión real de Diego y Lucía **no** se probó en navegador en este trabajo. El dry run con Admin SDK quedó bloqueado por ausencia de ADC en esta máquina; no se pidió ni expuso ninguna credencial.

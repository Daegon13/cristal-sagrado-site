# Gate de liberación Admin CMS 2.0

Revisión local del 5 de diciembre de 2026. Rama `feat/admin-cms-2.0`. No se ha hecho merge, push, despliegue ni escritura de producción.

| Gate | Estado | Evidencia o pendiente |
| --- | --- | --- |
| `PASS_MIGRATION_EMULATOR` | **PASS** | 52 legacy existentes importados, 52 reconciliados, segunda ejecución idempotente, rollback de 52, plan con 0 conflictos |
| `PASS_ADMIN_LOCAL` | **PARTIAL** | Chrome local y siete anchos aprobados; vista previa todavía aproximada y falta revisión real de Lucía desde teléfono |
| `PASS_PUBLIC_INTEGRATION_LOCAL` | **PARTIAL** | 71 páginas, 52 fichas, campos clave, creación y despublicación comprobados; faltan pruebas de navegador de cada acción y revisión de imágenes reales |
| `READY_FOR_PRODUCTION_CUTOVER` | **NO** | Faltan auditoría de reglas y claims desplegados, migrador de producción separado, respaldo fresco, revisión comercial de 52 diferencias y aprobación explícita |
| `PASS_PRODUCTION_VERIFIED` | **NO** | No se ha desplegado esta rama ni ejecutado el corte |

## Controles antes de pedir autorización final

- [ ] Comparar las reglas actuales de Firestore con todas las colecciones existentes y comprobar custom claim `admin` de las cuentas autorizadas.
- [ ] Preparar y probar el ejecutor de producción con cuenta de servicio acotada, plan en seco, respaldo inmutable y precondiciones.
- [ ] Repetir la reconciliación con respaldo fresco; revisar cada cambio comercial y editorial con Lucía.
- [ ] Revisar el panel con Lucía desde un teléfono físico. Si la LAN no conecta, tramitar solo los puertos acotados; no deshabilitar el firewall global.
- [ ] Validar el manifiesto de revisión y el workflow programado en un entorno de prueba, incluidas fallas de Firestore y de deploy.
- [ ] Resolver o aceptar formalmente los 13 avisos de `npm audit` (7 moderados, 6 altos) sin `npm audit fix --force` indiscriminado.
- [ ] Realizar QA de creación, duplicación, archivado, restauración, todas las pestañas, teclados y acciones secundarias en navegador.
- [ ] Obtener aprobación explícita para merge, reglas, claims, migración definitiva, variable `CATALOG_CMS_ENABLED` y habilitación de escrituras reales.

## Resultado local y accesos

- Tests unitarios: `npm test` — 64/64.
- Emulador: `tests/catalog-security.emulator.mjs`, `tests/catalog-cms.emulator.mjs`, `tests/catalog-reorder.emulator.mjs` — aprobados.
- Build normal y CMS: `npm run build` + `npm run test:build` — aprobados con Node 22.19.
- QA de navegador: `scripts/qa-admin-browser.mjs` — Chrome local, anchos 320, 360, 390, 414, 768, 1024 y 1440 px sin desborde, búsqueda sin nuevas solicitudes Firestore.
- URL local durante la sesión de prueba: `http://127.0.0.1:4322/admin/?emulator=2`. Solo funciona mientras el servidor y el emulador aislado sigan activos; la cuenta de prueba está en `.local/catalog-migration/dev-admin.json`.
- Comparativas: capturas base `docs/visual-qa/cms-admin-*.jpg` y nuevas `docs/visual-qa/admin2-after-*.jpg`.

## Rollback

Para el emulador aislado, `node scripts/rollback-catalog-emulator.mjs --apply` exige que los 52 documentos sigan idénticos a los migrados; entonces restaura el respaldo inicial con precondición de versión y elimina rutas/historial creados por la migración. Un cambio posterior detiene la operación. En producción se necesita un procedimiento separado con respaldo fresco y revisión humana; Pages conserva el último despliegue si falla el build.

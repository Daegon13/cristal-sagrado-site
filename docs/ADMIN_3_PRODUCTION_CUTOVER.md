# Admin 3.0 — protocolo de corte a producción

**Estado al 7 de diciembre de 2026: corte de datos y activación CMS v2 ejecutados.** Los 52 trabajos fueron migrados, las reglas revisadas se desplegaron y el manifiesto público indica snapshot v2 con escrituras habilitadas. Sigue pendiente la prueba completa de publicación y restauración desde el panel real y la aceptación personal de Lucía. Véase `ADMIN_3_PRODUCTION_REPORT_2026-12-07.md` para recibos, Actions, evidencia y gates actuales.

## Responsables y límites

| Operación | Responsable | Evidencia exigida |
| --- | --- | --- |
| Referencia editorial de 52 filas | Catálogo público aprobado | Diferencias privadas por ID y campo verificadas contra la web; precio, descripción, URL y condiciones conservados |
| ADC y operación Firebase | Propietario o operador Firebase autorizado | Proyecto `casa-minndara`, permisos mínimos de lectura/escritura; credenciales fuera de Git y chat |
| Reglas y claims | Operador Firebase + revisor de seguridad | Reglas auditadas; Diego y Lucía con `admin: true`; anónimo y otro usuario rechazados |
| Merge/Pages/variables | Propietario del repositorio | Workflow y manifest público verificados; último deploy válido conservado |
| Aceptación funcional | Lucía | Edición, borrador, publicación y teléfono físico reales |

El propietario autorizó expresamente el corte definitivo el 7 de diciembre de 2026. Este documento conserva el protocolo y los controles de rollback; el informe enlazado registra lo que se ejecutó y lo que todavía requiere verificación real.

## Preflight obligatorio

1. Confirmar `main`, `gh-pages`, último Actions y variables reales. Comparar el manifiesto desplegado con el inventario congelado. Detenerse si hay un nuevo build o cambio editorial no revisado.
2. Verificar de nuevo reglas desplegadas, claims y accesos. La release leída el 6/12 tiene SHA-256 `865daf02f231ae9bdaea857c8ed5075a1d946ee66a1f05f60e6582a6b8a22086` y **no** es compatible con borradores/historial CMS. No suponer que sigue igual.
3. Revisar `docs/ADMIN_3_APPROVED_CATALOG.json` y el plan privado `.local/admin-3-cutover/plan-*.json`. Comprobar 52 IDs, 52 URLs, 0 extras, textos aprobados, duración y SEO. El plan Admin SDK del 6/12 tiene SHA-256 `37c165f99ca0025885d157cbe03de11441032ea31153fe925b11f5cd8a627d5c`, 52 estados anteriores, 988 diferencias de campos CMS y 0 conflictos. Los planes Admin SDK y Firebase CLI coinciden exactamente en origen, respaldo y diff. Conservarlos fuera de Git y regenerar uno fresco si cambian documentos reales.
4. ADC legítimas están configuradas localmente mediante Google Cloud CLI 594.0.1, con cuota `casa-minndara`; el archivo y sus tokens permanecen fuera del repositorio y del chat. La cuenta pudo leer Firestore, Auth y Rules. Antes de escribir, confirmar permiso de escritura Firestore y releer el estado; `roles/datastore.user` es el rol estándar de datos. La sesión Firebase CLI solo permite `--firebase-cli-oauth` para dry run de lectura; aplicar o revertir exigen Firebase Admin SDK con ADC.
5. Probar reglas propuestas en emulador con cuenta admin y cuentas rechazadas; inspeccionar otras colecciones del proyecto antes de desplegar reglas. En producción solo existen `services` y `settings` como colecciones principales; `settings` contiene 2 documentos. El respaldo privado de reglas desplegadas tiene SHA-256 `865daf02f231ae9bdaea857c8ed5075a1d946ee66a1f05f60e6582a6b8a22086`; las reglas propuestas tienen SHA-256 `0543d820ef6e21a892cdceb62c0f885f65f3e953a29dce57b529d6ec9899be69`. Ejecutar `npm test`, build CMS emulado, `npm run test:build`, QA de navegador y `git diff --check` sobre el commit candidato.

## Secuencia propuesta después de la autorización del corte de datos

1. Confirmar que el código autorizado ya está en `main`, con `CATALOG_CMS_ENABLED` y `CATALOG_ADMIN_WRITES_ENABLED` apagados, y que el nuevo Admin se sirve sin escrituras habilitadas.
2. Desplegar `firestore.rules` revisadas. Verificar con lecturas reales la release, el claim de ambas cuentas, lectura de servicios, lectura privada de borradores e historial, y rechazo de usuarios ajenos. Si algo falla, restaurar la release anterior antes de continuar.
3. Ejecutar el dry run **fresco**, ya con las reglas nuevas: `node scripts/cutover-catalog-production.mjs --project=casa-minndara`. El script crea un plan fechado en `.local/admin-3-cutover/` con respaldo completo de `services`, `serviceDrafts`, `servicePaths` e historiales, diferencias por campo, timestamps y conflictos. Exigir 52 actualizaciones, 0 extras, 0 conflictos y ninguna ruta, historial o borrador preexistente para este corte inicial. Cotejar el plan con la web aprobada y el dry run anterior al corte. No usar el migrador de emulador en producción.
4. Registrar el SHA-256 de reglas del preflight. En la ventana aprobada, ejecutar `node scripts/cutover-catalog-production.mjs --project=casa-minndara --plan=RUTA_PRIVADA --apply --confirm-production-write=casa-minndara --expected-rules-sha256=HASH_AUDITADO`. El script relee proyecto, reglas, claims y documentos; exige igualdad con el plan; guarda respaldo privado antes de una transacción atómica; verifica paridad 52/52 y escribe recibo privado. Ante interrupción después de la transacción, repetir con el mismo plan recupera el recibo sin volver a escribir.
5. Conservar `CATALOG_ADMIN_WRITES_ENABLED` apagado. Activar `CATALOG_CMS_ENABLED=1` y ejecutar el workflow de Pages autorizado. Verificar `catalog-revision.json` con `snapshotVersion: 2`, 52 IDs/URLs, tarjeta y ficha de cada categoría, sitemap y ausencia de texto legacy. Comprobar 52/52 contra Firestore real y que una ejecución programada sin cambios no construye ni despliega.
6. Solo tras esa paridad, activar `CATALOG_ADMIN_WRITES_ENABLED=1` y ejecutar una publicación de Pages autorizada para producir `cmsWritesEnabled: true`. Verificar Admin en sesiones nuevas de Diego y Lucía; crear un borrador controlado, comprobar web intacta, publicar y esperar la revisión automática. Verificar un servicio nuevo, modificado y retirado. No exponer ningún token GitHub en el navegador.
7. Lucía revisa desde su teléfono real. Registrar `PASS_LUCIA_ACCEPTANCE` únicamente después de su confirmación. Las ediciones posteriores se reflejan mediante el cron; Lucía no debe hacer deploys manuales.

## Rollback y condiciones de detención

- Antes de habilitar escrituras, si falla el build CMS, Pages conserva el último deploy válido. Dejar ambos flags apagados o desactivar el que corresponda y generar un build v1 aprobado; no publicar un fallback CMS incierto.
- Si falla la transacción de migración, no habrá escrituras parciales de servicios. Rehacer lectura y plan; no forzar documentos que cambiaron.
- Si la migración terminó y aún no hay ediciones posteriores, ejecutar `node scripts/cutover-catalog-production.mjs --project=casa-minndara --plan=RUTA_PRIVADA --rollback=RUTA_RECIBO --confirm-production-write=casa-minndara --expected-rules-sha256=HASH_AUDITADO`. El rollback comprueba **todas** las marcas de actualización y el estado de borradores, rutas e historiales; si cualquiera difiere, se detiene. No restaura sobre trabajo posterior de Lucía.
- Si ya hubo edición administrativa, detener escrituras, conservar recibo/respaldo y resolver conflictos documento por documento con el operador y Lucía. Revisar por separado el rollback de reglas y Pages. Nunca eliminar historia o borradores posteriores de forma automática.
- Los archivos de plan, respaldo, intención y recibo están bajo `.local/admin-3-cutover/`, ignorado por Git. Guardar copia privada y cifrada según la política del propietario; no subirlos a Pages.

## Gates previos y pendientes

- [x] Inventario público congelado, 52 IDs y URLs.
- [x] Reconciliación en emulador, reglas emuladas y E2E local básico.
- [x] Auditoría real de estructura, claims y reglas, solo lectura.
- [x] Dry run real de solo lectura con sesión Firebase CLI: 52 actualizaciones, 0 conflictos, plan y respaldo privados por ID y campo.
- [x] Plan privado de 52 servicios cotejado con la web aprobada; 988 cambios de esquema y copy, sin diferencias en nombre, precio ni categoría.
- [x] ADC legítimas y dry run del ejecutor Admin SDK: 52/52, plan privado completo, paridad con lectura CLI.
- [x] Transacción y rollback ensayados en emulador aislado: 52/52, segunda aplicación rechazada y edición posterior protegida.
- [x] Auditoría de colecciones principales: solo `services` y `settings`; respaldo privado de reglas actuales.
- [x] Diego y Lucía confirmaron acceso al listado del panel público después del despliegue de reglas.
- [ ] Rechazo de un usuario ajeno autenticado en el panel público; anónimo y usuario sin claim ya fueron rechazados por la API y el emulador, respectivamente.
- [ ] Revisión desde teléfono físico y comprobación de la red local.
- [ ] Ensayo del cron CMS v2 en entorno aislado y auditoría de permisos de otras colecciones.

No se autoriza automáticamente ningún paso sensible al completar este documento.

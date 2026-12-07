# Admin 3.0 — corte de producción del 7 de diciembre de 2026

## Estado actual

El catálogo CMS v2 está desplegado en `casa-minndara` y el sitio público lee los 52 trabajos migrados. **La aceptación integral sigue pendiente de una publicación y restauración hechas desde una sesión real del panel**, además de la confirmación personal de Lucía. No confundir las pruebas locales o la lectura Admin SDK con esa evidencia.

## Corte y respaldo

- Código de referencia: `baaeca3921844791612dbd083df86daddceea0af` en `main` (PR #16). La rama `gh-pages` se actualizó mediante Actions, sin un nuevo cambio de código.
- Reglas reales antes: SHA-256 `865daf02f231ae9bdaea857c8ed5075a1d946ee66a1f05f60e6582a6b8a22086`. Reglas desplegadas ahora: SHA-256 normalizado `0543d820ef6e21a892cdceb62c0f885f65f3e953a29dce57b529d6ec9899be69`, idénticas a `firestore.rules`. Respaldo privado anterior en `.local/admin-3-cutover/deployed-rules-before-cutover.rules`.
- Dry run fresco tras las reglas: 52 documentos existentes, 52 actualizaciones, 0 altas, 0 extras, 0 conflictos, 0 borradores, 0 rutas y 0 historiales previos; 52 IDs y 52 URLs únicos. Origen, respaldo, diff y conflictos coincidieron con el plan anterior. Nombres, precios y categorías se conservaron.
- Plan privado: `.local/admin-3-cutover/plan-2026-12-07T04-44-49.021Z-7ba0b40b-f2ed-4421-9530-744b19b5c47d.json`, SHA-256 `fa1a95c04689e6ee1299c2d074bdeb9f7f3e4968043e3fc0889612bf153dc813`.
- Respaldo inmediatamente anterior a la transacción: `.local/admin-3-cutover/backup-2026-12-07T04-45-33.117Z-9fcc089a-cb4f-44bf-b8ee-3c31be73ab62.json`, SHA-256 `47e4753d85db2e73f86b29bbfc1c7d1d2180b4c33df749432f76265b1f549327`.
- Recibo de migración: `.local/admin-3-cutover/receipt-2026-12-07T04-45-51.809Z-d320add5-f1a3-4af7-8590-9d52a6c23c77.json`, SHA-256 `a5b26874940b5344e25697f004e036031d790af2cd2ac9f710112582325c36a6`. La transacción confirmó 52/52 y una segunda ejecución con el mismo plan detectó el estado ya aplicado con **0 escrituras**.
- Los archivos privados están ignorados por Git. La copia del contenido legacy permanece en el respaldo y en la versión inicial del historial de cada trabajo.

## Producción publicada

| Comprobación | Resultado |
| --- | --- |
| Variables del entorno `github-pages` | `CATALOG_CMS_ENABLED=1`, `CATALOG_ADMIN_WRITES_ENABLED=1` |
| [Build CMS v2](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47751907997) | Aprobado, snapshot v2 con escrituras apagadas durante la verificación de paridad |
| [Build con escrituras](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47752233303) | Aprobado, `cmsWritesEnabled: true` |
| [Manifiesto público](https://cristal-sagrado.com/catalog-revision.json) | `snapshotVersion: 2`, 52 IDs, `cmsWritesEnabled: true`, revisión inicial `2706ca4d76465a3f213048cb202eac96fb9d3355238b3009f56a359e2d7a282d`; el campo `commit` identifica el último build de `main` |
| Compilación local desde Firestore real | 72 páginas, 52 rutas CMS, `test:build` aprobado |
| Verificación HTTP del sitio desplegado | 20 tarjetas blancas, 18 rojas, 5 negras y 9 verdes; 52 fichas con precio, CTA y canonical; 52 URLs en sitemap, 0 errores |
| Detección de cambios sin publicación | Revisión Firestore y Pages iguales; el comprobador indicó `build omitido` |

## Seguridad y acceso

- Ambas cuentas siguen habilitadas con claim booleano `admin: true`. Diego y Lucía confirmaron personalmente que pueden actualizar el panel público y ver el listado tras el despliegue de reglas.
- La API pública rechazó con HTTP 403 lecturas anónimas de `serviceDrafts`, `servicePaths` y `serviceHistory`; `settings` mantuvo su lectura pública prevista. Las pruebas de reglas en emulador rechazaron usuarios sin claim administrativo y escrituras indebidas.
- La prueba de un usuario real autenticado sin permiso administrativo en producción todavía no se ejecutó. Tampoco se tomó una captura autenticada del panel con los datos definitivos.
- El intento de iniciar Chrome headless con depuración remota para ampliar la QA visual fue rechazado por la revisión automática de herramientas. No se declara una prueba visual de navegador en producción.

## Gates

| Gate | Estado | Evidencia o dependencia |
| --- | --- | --- |
| `PASS_AUTH_REGRESSION` | PASS por confirmación de usuarios | Ambos administradores ven el listado tras el cambio de reglas |
| `PASS_PRODUCTION_SECURITY` | PARCIAL | Reglas reales auditadas, 403 anónimo y rechazo emulado; falta un usuario real ajeno autenticado |
| `PASS_PRODUCTION_MIGRATION` | PASS | 52/52, 0 conflictos, respaldo y recibo privados |
| `PASS_PRODUCTION_PARITY` | PASS | Revisión pública igual al build desde Firestore real; 52 tarjetas, fichas y URLs comprobadas |
| `PASS_CMS_V2_DEPLOYMENT` | PASS | Actions y manifiesto v2 |
| `PASS_ADMIN_WRITES` | PENDIENTE | Falta guardar un borrador desde el panel real |
| `PASS_PRODUCTION_PUBLICATION` | PENDIENTE | Falta publicar, comprobar rebuild y restaurar desde el panel real |
| `PASS_PRODUCTION_REGRESSION` | PARCIAL | 70 pruebas, 4 suites de emulador, build y HTTP público; falta QA visual de navegador autenticado |
| `PASS_LUCIA_ACCEPTANCE` | PENDIENTE | Requiere confirmación personal tras gestionar y publicar un trabajo |

## Siguiente comprobación controlada

El trabajo `YEIHxQkzDINmPRs17Wyl` (Invocación de Energía Solar) está en versión 1, sin borrador ni marcador de prueba. Se pidió agregar ` [Prueba CMS 07/12]` a su descripción corta y guardar **solo un borrador** desde el panel. La web debe permanecer sin el marcador. Tras comprobarlo, se podrá publicar, observar el rebuild automático y restaurar la versión inicial sin dejar el marcador visible.

El rollback documentado en `ADMIN_3_PRODUCTION_CUTOVER.md` sigue disponible solo mientras no haya cambios administrativos posteriores. Nunca restaurar automáticamente encima de una edición legítima.

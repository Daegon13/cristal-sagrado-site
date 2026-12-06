# Admin 3.0 — informe de pruebas

Fecha: 6 de diciembre de 2026. Entorno: Node 22.19, Firebase Auth/Firestore Emulator en proyecto `demo-cristal-catalog`, Astro/Chrome local. Datos de cuenta de desarrollo solo en `.local/catalog-migration/dev-admin.json`.

| Verificación | Resultado | Alcance |
| --- | --- | --- |
| `npm test` | 67/67 | Incluye auth, copy aprobado, migración, datos públicos, CTA y SEO |
| Reglas y CMS emulados | PASS | Anónimo y usuario sin claim rechazados; admin con borrador, publicación, URL inmutable, despublicación, historial, creación y orden |
| Reconciliación legacy | PASS | 52/52, segunda ejecución idempotente, sin ID duplicado |
| Build v1 | PASS | 71 páginas, 52 fichas, fuente aprobada actual |
| Build CMS v2 | PASS | 71 páginas y 52 fichas tras migración emulada |
| Chrome Admin 3.0 | PASS local | 320, 360, 390, 414, 768, 960, 1024, 1280 y 1440 px; sin desborde horizontal; barra inferior visible; tarjeta y ficha en preview; comparación público/borrador. Repetido sobre la URL LAN desde Chrome del equipo. |
| Borrador → publicación → restauración | PASS local | Editar precio y descripción desde Chrome; borrador privado sin cambiar HTML/servicio publicado; publicar; nuevo build actualiza tarjeta/ficha y revisión; restaurar versión inicial como borrador y publicar; nuevo build recupera originales |
| Campos y estados CMS | PASS local | Ensayo emulado adicional: imagen principal y adicional, SEO, etiqueta, duración, CTA, servicio nuevo y despublicación; build y verificación de HTML, sitemap y rutas. Reordenamiento cubierto por prueba emulada de CMS. |
| Estado real de producción | NO GO | Sin migración, reglas nuevas, flag CMS ni escrituras reales |

La prueba de Chrome creó un borrador para `luw1YNCIyzJLXRfQTPb7`, cambió temporalmente 4500→7777 UYU y la descripción corta, verificó que el HTML y el documento publicado seguían intactos tras guardar, publicó versión 2 y comprobó el nuevo build (`d6cec8df…`). Después restauró versión 1 como borrador y publicó versión 3; el build final (`cef4fd34…`) mostró 4500 UYU y el texto aprobado en tarjeta y ficha. Todo ocurrió en emulador; el snapshot v1 del repositorio se restauró después del ensayo.

Las capturas actuales están en `docs/visual-qa/admin3-after-*.jpg`; [comparativa](visual-qa/admin3-comparison.html). La vista LAN usa otro emulador con solo los 52 textos públicos aprobados, sin respaldo legacy. URL `http://192.168.1.6:4323/admin/?emulator=2`: HTTP y Chrome en el equipo verificados; conexión desde teléfono físico no confirmada. Chrome automatizado no equivale a Safari ni WebView. Tampoco se ejecutó el dry run real del Admin SDK: requiere ADC legítimas. El runner de producción pasó revisión de sintaxis y controles locales, pero su transacción y rollback reales siguen sin evidencia. La lectura real de Firestore, reglas y claims fue solo de auditoría.

## Gates solicitados

| Gate | Estado al cierre local |
| --- | --- |
| `PASS_AUTH_REGRESSION` | PARCIAL: pruebas unitarias/emulador; falta sesión real de Diego y Lucía |
| `PASS_DATA_RECONCILIATION` | PASS local: 52/52; producción pendiente |
| `PASS_VISUAL_EDITOR_LOCAL` | PASS Chrome local, 9 anchos; teléfono pendiente |
| `PASS_CMS_E2E_LOCAL` | PASS para edición visual de precio/descripción/restauración, más publicación emulada de imágenes, SEO, etiquetas, alta y despublicación, y prueba de orden. No cubre todas las combinaciones posibles ni producción. |
| `READY_FOR_PRODUCTION_CUTOVER` | NO: ADC/dry run real, revisión humana y teléfono pendientes |
| `PASS_PRODUCTION_MIGRATION` | NO |
| `PASS_PRODUCTION_PUBLICATION` | NO |
| `PASS_LUCIA_ACCEPTANCE` | NO: requiere revisión de Lucía |

# Admin 3.0 — paridad de datos

Fecha: 6 de diciembre de 2026. Referencia: [catálogo público congelado](ADMIN_3_APPROVED_CATALOG.json), 52 trabajos, commit `983330c` y snapshot SHA-256 `f135837c794da7f8b66b767d8444d227516777bbf6e1d5dce449dce65ae1aab2`.

| Campo | Fuente inicial / tratamiento | Resultado local |
| --- | --- | --- |
| ID, nombre, precio, categoría | Documento real cotejado con catálogo aprobado; sin crear IDs | 52/52 conservados y coincidentes |
| Slug y URL | Catálogo público aprobado; rutas permanentes reservadas por ID | 52/52, sin duplicados |
| Descripción corta y larga | Copy aprobado efectivo, nunca texto legacy | 52/52 en emulador y HTML CMS |
| Intenciones, ideal para, características, límites | Copy aprobado efectivo | 52/52 en emulador; superficies públicas verificadas |
| Orden | Orden público relativo, normalizado a posiciones 1…N por categoría | 52/52; orden visual conservado |
| Duración | Documento real; dato interno hasta publicación CMS v2 | Conservada donde existe, sin inventar duración |
| SEO | Metadatos editoriales existentes; para el resto, título con nombre aprobado y descripción corta aprobada | 52/52; sin texto legacy |
| Imagen y etiquetas | Sin equivalente público inicial; listas opcionales vacías | Sin imágenes ni etiquetas inventadas |
| WhatsApp | Texto aprobado, o generador directo existente cuando está vacío | URL y CTA compartidos con la web |
| Datos privados e históricos | Respaldo/historial privados bajo reglas administrativas | Emulador verificado; producción pendiente |

El origen real actual tiene 52 servicios legacy y 0 borradores, rutas e historiales. La comparación directa muestra 398 diferencias existentes: `slug`, `descriptionShort`, `descriptionLong`, `intent`, `benefits`, `idealFor` y `notFor` difieren en 52 documentos cada uno; `order`, en 34. El plan completo de migración compara además nuevos campos y retiro de `description` legacy, por eso su número de cambios de campo es mayor que 398. Los valores anteriores y propuestos están solo en `.local/catalog-migration/reconciliation.json`, fuera de Git y de la carpeta pública.

## Resultado comprobado

- Dry run local contra respaldo real: 0 altas, 52 actualizaciones, 0 conflictos, 0 extras.
- Emulador: 52/52 migrados; segunda ejecución 52/52 idénticos; 52 fichas y 4 categorías generadas.
- Prueba de edición: el precio y la descripción cambiaron primero en borrador privado, después en Firestore publicado y luego en tarjeta/ficha tras el build. La restauración creó un borrador y volvió a publicar la versión inicial; el build final mostró los originales.
- **Producción:** 0 documentos migrados. No hay paridad Admin/web real ni evidencia de publicación real CMS v2. Este informe no habilita el corte.

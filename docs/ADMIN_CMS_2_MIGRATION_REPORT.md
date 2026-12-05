# Reconciliación inicial del catálogo

Fecha: 5 de diciembre de 2026. Origen: snapshot v1 más `approved-copy.public.json`; respaldo legacy de solo lectura en `.local/catalog-migration/live-backup-readonly.json`.

## Resultado de desarrollo

| Etapa | Resultado |
| --- | --- |
| Inventario inicial | 52 IDs existentes, 52 activos; ver `CMS_INVENTORY.md` para la lista completa de ID, categoría, slug y precio |
| Plan contra los 52 documentos legacy | 0 altas, 52 actualizaciones controladas, 0 extras, 0 conflictos |
| Primera aplicación en emulador aislado | 52/52 en paridad, IDs conservados, ningún duplicado |
| Segunda aplicación | 52/52 idénticos |
| Rollback de prueba | 52 documentos restaurados al estado legacy; nuevo plan: 52 actualizaciones |
| Build CMS posterior | 71 páginas; 52 fichas y categorías en HTML |

El informe privado `.local/catalog-migration/reconciliation.json` contiene, por ID y campo, valor anterior, propuesto, fuente, acción y conflictos. El respaldo inicial `.local/catalog-migration/backup-initial.json` conserva datos y marcas de versión; no se incorpora a Git ni a Pages porque incluye el texto antiguo. La fuente de precio, nombre y categoría se coteja con el respaldo; el texto visible proviene exclusivamente del copy aprobado. `order` se normaliza a 1…N por categoría. El historial inicial privado conserva el documento legacy; `services` deja de llevar la descripción antigua.

## Inventario reconciliado por ID

| ID conservado | Acción inicial | Campos revisados |
| --- | --- | ---: |
| luw1YNCIyzJLXRfQTPb7 | Actualizar | 19 |
| IQp2RIdqARfFugWtaexp | Actualizar | 19 |
| vhoqN6w9r6zhbLWZTd4i | Actualizar | 19 |
| nesjie2FyEWyelkwYhaa | Actualizar | 19 |
| 6QolFvje4gaPOf4YOafL | Actualizar | 19 |
| rBJFbOeDn0SmNUtletJJ | Actualizar | 19 |
| MyryD5jjM6flMGtlw3tX | Actualizar | 19 |
| IMlJmFEpWmWcAwz8kKNd | Actualizar | 19 |
| F7YcuLBQZj93XkPSQZSh | Actualizar | 19 |
| 7N4u3EMTr8NL8AUiyETg | Actualizar | 19 |
| 409J8YXZXuVmaKGlFb8i | Actualizar | 19 |
| kNBGLGwgUAe1orua6Ohv | Actualizar | 19 |
| MXXxa0h2ITAWNUemQ76F | Actualizar | 19 |
| VqmGxZdPpaYc3i2WY0yr | Actualizar | 19 |
| gsgeiaXgl9zMydZQaHIF | Actualizar | 19 |
| O6X307qtLtPOBDuWlHTM | Actualizar | 19 |
| 5ypFYab6pOQUUEg5uxJP | Actualizar | 19 |
| NVp8RlLEuoA6SgkUQo7j | Actualizar | 19 |
| YEIHxQkzDINmPRs17Wyl | Actualizar | 19 |
| hZNyUoaVSJheFsFhXkkO | Actualizar | 19 |
| Z92NADsHq462CcF7KON4 | Actualizar | 19 |
| nvhnjd8L7xWW9Koa2MvK | Actualizar | 19 |
| UH0M7WOl4Y1TB4Fmh2A9 | Actualizar | 19 |
| OC0HT3HWJbmc58nb7Z8B | Actualizar | 19 |
| sdODbRKIWMwhWFoVFgpd | Actualizar | 19 |
| h3oqdvRKpRyjs42mrY7P | Actualizar | 19 |
| l1IRySYo2QmwSQVzWeeK | Actualizar | 19 |
| dnZiEsXQuyDhpqjJk1nf | Actualizar | 19 |
| tCR5kVURpPtw6I4J54cY | Actualizar | 19 |
| tCF10LrIIhEzyRdqHTa2 | Actualizar | 19 |
| JohLTze1OFe6fIfydVpN | Actualizar | 19 |
| dJgx57Y7gGDNTHPdKE2Q | Actualizar | 19 |
| lmBfZjWQX5gc8mV1Znmg | Actualizar | 19 |
| mmczjk1FvFXJhPakRIb2 | Actualizar | 19 |
| bmbIBPP6Lepb1xzxsPHw | Actualizar | 19 |
| lXePVtAr0DSBnz0Bpj7B | Actualizar | 19 |
| zPm5c67qXVjQcHqPchXY | Actualizar | 19 |
| GDnXBgVjvl8LU5zIZfWS | Actualizar | 19 |
| QlDFNBKv7E8qVqcrXBZA | Actualizar | 19 |
| 5NRDbJXdLok8mO8gee43 | Actualizar | 19 |
| TUhsD6cnwpEf0XbJeKjF | Actualizar | 19 |
| hIvula42rjNCQrQuNq5n | Actualizar | 19 |
| KPQsu6Gj7T0Dc29se1fk | Actualizar | 19 |
| nmqDShSJXnJGNlshPTAB | Actualizar | 19 |
| YaxFmPDNNamWBUDOKTUV | Actualizar | 19 |
| S6iMwEtadrMwVykA5T0J | Actualizar | 19 |
| qfwjowyqiitiOkkiVRbO | Actualizar | 19 |
| xgiODe5XSSrg5pMWmo65 | Actualizar | 19 |
| rf1ffOm70DUBiK3dFbAR | Actualizar | 19 |
| 2p3H4imAToOfKtSw7nQZ | Actualizar | 19 |
| ebQaNVpX2aealMCdZya1 | Actualizar | 19 |
| M8pd64xxX0fkOIYdxHEM | Actualizar | 19 |

## Procedimiento de corte preparado

1. Confirmar que las reglas y claims desplegados son compatibles con las colecciones existentes; revisar la nueva versión de `firestore.rules` en emulador con un espejo de esquema real.
2. Hacer un respaldo nuevo de solo lectura inmediatamente antes del corte y comparar 52 IDs, precios, URLs y cambios concurrentes. Un cambio fuera del respaldo detiene el plan.
3. Revisar el informe por campo y aprobarlo humanamente. Preparar un ejecutor de producción con credenciales de alcance mínimo y precondiciones `updateTime`; el comando `--apply` de este repositorio acepta únicamente emulador `demo-`.
4. En una ventana controlada, aplicar reglas, claims, migración y build de Pages en ese orden, verificando la revisión desplegada y las 52 fichas. Habilitar escrituras reales del panel solo después de comprobarlo.
5. Ante un fallo, conservar la última versión válida de Pages, detener publicaciones y comparar versiones con el respaldo antes de restaurar. No restaurar sobre cambios posteriores de Lucía. El rollback automatizado de este repositorio opera solo en emulador.

La migración real, reglas de producción, claims, merge y activación de escrituras siguen sin autorizar. El migrador de producción todavía no existe: **no ejecutar el corte con el script de emulador**.

# Auditoría Admin CMS 2.0 — 5 de diciembre de 2026

## Estado comprobado

- Rama de trabajo: `feat/admin-cms-2.0`, creada desde `20eb7b8ca3fba8cd06566ead5fb78335b798b9a3`. El árbol estaba limpio antes de comenzar.
- El último commit de `gh-pages` consultado fue `53634c2`, cuyo mensaje identifica exactamente `20eb7b8`. El [workflow de push](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47549282016) de ese commit terminó en éxito. El HTML de inicio y `admin/app.js` descargados de `cristal-sagrado.com` coincidieron byte por byte con los blobs de ese artefacto; `admin/app.js` también coincidió con `public/admin/app.js` del commit de referencia. Esto verifica esas superficies en ese momento, no todos los archivos del sitio ni futuras publicaciones.
- `services` de producción solo se leyó mediante el respaldo privado previo. No se ejecutaron escrituras de producción. Las reglas y custom claims *desplegados* no se pudieron verificar desde el repositorio.
- La snapshot v1 aplica el copy aprobado en `getPublicServices()`. El panel anterior mostraba Firestore legacy sin esa capa. Los 52 documentos legacy ya existían; el migrador anterior trataba sus diferencias como conflicto y no los actualizaba.

## Cambios implementados

1. La reconciliación toma los campos visibles de la versión pública aprobada, mantiene IDs y slugs, normaliza `order` a posiciones pequeñas por categoría y guarda el texto legacy en respaldo e historial privados. Tiene plan por campo, comparación contra respaldo, precondición `updateTime`, commit atómico por servicio, reejecución idempotente y rollback de emulador.
2. El editor y la web comparten el generador del CTA directo. La descripción larga aparece en la ficha completa; se conservan límites, condiciones y el CTA guiado. Las imágenes adicionales aparecen en la ficha cuando existen.
3. El buscador filtra en memoria sin lecturas por tecla, ignora acentos y mayúsculas y descarta respuestas obsoletas. Reordenar guarda una transacción independiente que conserva borradores. El listado es más compacto, tiene menú secundario y enlace a la ficha.
4. El panel muestra dashboard, pestañas de edición, avisos de cambios sin guardar, estado de build local o revisión pública según el origen y una vista previa local. La configuración general quedó explícitamente deshabilitada porque sus campos no llegan al HTML público.
5. `admin/` es la fuente única. `scripts/sync-admin.mjs` genera `public/admin/` en desarrollo y build. El workflow programado consulta la revisión de Firestore y omite el build y despliegue cuando coincide con el manifiesto público.

## Lecturas y coste de sincronización

| Flujo | Antes | Ahora | Evidencia |
| --- | ---: | ---: | --- |
| Búsqueda por tecla en Admin | Nueva consulta de categoría y borradores | 0 lecturas adicionales tras carga | Chrome local: búsqueda sin acentos, cero solicitudes nuevas |
| Categoría pública en CMS | 0 consultas cliente, arquitectura previa CMS | 0 consultas cliente | Chrome local y HTML estático |
| Cron, si CMS se activa | Hasta 96 builds/día; unas 4.992 lecturas de servicio/día | Hasta 96 comprobaciones/día y aproximadamente las mismas 4.992 lecturas; build solo si cambia la revisión | Cálculo 96 × 52, no medición de factura |
| Inicio del panel | No había resumen | Una consulta de `services` y, en emulador, otra de borradores | Chrome local; 13–16 solicitudes Firestore observadas según la sesión, no benchmark |

La comprobación programada sigue leyendo el catálogo completo. Un documento de metadatos transaccional podría reducir esas lecturas, pero requeriría validar todas las rutas de escritura y reglas antes de usarlo como fuente de cambio. La activación bajo demanda necesitaría un servidor autenticado; no se incluyeron tokens de GitHub en el navegador.

## Calificación técnica orientativa (1–5)

| Dimensión | Antes | Ahora | Límite de la evaluación |
| --- | ---: | ---: | --- |
| Funcionalidad | 2 | 4 | Configuración general deshabilitada; faltan pruebas de todos los controles desde navegador |
| Usabilidad | 2 | 3 | Vista previa aproximada y revisión con Lucía pendiente |
| Responsive | 3 | 4 | Chrome local en siete anchos; teléfono físico pendiente |
| Seguridad | 2 | 3 | Reglas nuevas pasan emulador; reglas reales y claims sin auditar |
| Mantenibilidad | 2 | 4 | Fuente Admin única y matriz de campos; siguen dependencias vulnerables |
| Sincronización real | 1 | 3 | Integración local comprobada; corte y despliegue reales pendientes |

Estas puntuaciones son juicio de revisión del código y pruebas locales, no métricas de producción.

## Evidencia y límites

- `npm test`: 64 pruebas, 64 aprobadas.
- Emulador aislado: 52 documentos legacy importados, 52 actualizados, segunda ejecución 52 idénticos, rollback 52 restaurados. Pruebas de reglas, CMS y reordenamiento de 20 servicios aprobadas.
- `npm run build` y `npm run test:build` con Node 22.19: 71 páginas y 52 fichas. Flujo CMS con modificación de campos, creación y despublicación verificado localmente.
- Chrome local: siete anchos sin scroll horizontal; búsqueda en memoria; screenshots en `docs/visual-qa/admin2-after-*.jpg`. Las capturas `cms-admin-*.jpg` del commit base sirven como comparación anterior.
- No se probó un teléfono físico, Safari, WebView, la entrega de Pages de esta rama ni una migración de producción.

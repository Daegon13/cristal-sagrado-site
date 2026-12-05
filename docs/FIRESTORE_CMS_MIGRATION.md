# Catálogo CMS — desarrollo aislado (5 de diciembre de 2026)

## Diagnóstico

- Astro 7.3.5 genera HTML estático. `main` se publica en GitHub Pages mediante `.github/workflows/pages-deploy.yml`.
- El panel anterior leía y escribía `services` directamente. Podía crear, editar, borrar y reordenar, pero no distinguía borrador de publicado, no guardaba historial ni verificaba versiones. La allowlist de correos del navegador no era una barrera de seguridad.
- Las tarjetas de categoría consultaban Firestore en el navegador. Las 52 fichas, las guías relacionadas y `sitemap.xml` usaban `src/data/generated/services.public.json` en build. El overlay de `src/data/approved-copy.public.json` aplicaba seis campos aprobados a las 52 identidades. Por tanto, el panel no podía actualizar todas las superficies de forma consistente.
- El Firestore de producción respondió a una **consulta de solo lectura** con 52 servicios activos. Los 52 tienen `duration`; los 52 carecen de `slug` y del copy estructurado; 34 carecen de `order`. El snapshot normaliza los slugs y el orden; el overlay contiene el copy aprobado. El respaldo raw está solo en `.local/catalog-migration/live-backup-readonly.json`.
- No hay evidencia en este repositorio de las Security Rules desplegadas ni del claim `admin` de las cuentas reales. La regla nueva se probó únicamente en emulador.

## Arquitectura implementada para el corte

```mermaid
flowchart LR
  A[Admin autenticado] --> D[serviceDrafts privados]
  D -->|Publicar con transacción y versión| S[services publicados]
  S --> H[serviceHistory privado]
  S --> P[servicePaths: slug permanente]
  S -->|Build automático cada 15 min| B[Astro HTML estático]
  B --> C[GitHub Pages: catálogo, fichas, guías y sitemap]
```

Las páginas institucionales siguen estáticas. En modo CMS, el build lee una vez los servicios activos desde Firestore, crea el snapshot público v2 con campos permitidos y genera catálogo, fichas, guías y sitemap a partir de él. Las categorías no hacen lecturas Firestore en el navegador. Un build fallido no sustituye el último sitio publicado. La programación `7,22,37,52 * * * *` solo se activa con la variable del repositorio `CATALOG_CMS_ENABLED=1`. La publicación puede demorarse más de 15 minutos si GitHub retrasa o descarta un run programado; hay que monitorear Actions.

En `services/{id}` quedan ID, nombre, slug, categoría, precio, moneda UYU, textos, listas de orientación y límites, etiquetas, imágenes HTTPS, duración, estado, destacado, orden, SEO, fechas y versión. `serviceDrafts/{id}` conserva la propuesta sin cambiar el publicado; `serviceHistory/{id}/versions/{n}` conserva cada publicación y cambio de estado; `servicePaths/{category_slug}` reserva URLs. Cambiar el nombre no cambia el slug. Se prohíbe cambiar categoría o slug después de publicar; así se preservan las URLs anteriores sin necesitar redirecciones nuevas. El texto `description` legacy y la duración raw se conservan aunque el nuevo render use `descriptionShort`/`descriptionLong`.

El panel usa Auth con claim `admin` y las Rules validan permisos en Firestore, no en el navegador. Las escrituras del panel de esta rama se habilitan **solo** en `?emulator=1` sobre host local/LAN; el modo de producción queda de solo lectura mientras no haya un corte autorizado y verificado. El Admin SDK de la cuenta de desarrollo se conecta exclusivamente al Auth Emulator de un proyecto `demo-`.

## Migración y paridad

1. `node scripts/audit-live-catalog.mjs` consulta producción **solo para lectura** y crea un respaldo privado local y el informe `.local/catalog-migration/live-audit.json`. Repetir inmediatamente antes del corte; no usar un respaldo viejo.
2. `node scripts/migrate-catalog.mjs --dry-run` crea un plan y respaldo previo del destino. `--apply` exige `FIRESTORE_EMULATOR_HOST` en loopback y proyecto `demo-`; no puede escribir en producción. Compara ID y cada campo fuente, detiene conflictos y documentos extra, crea solo los ausentes, reserva slugs y registra la versión inicial. Se puede repetir sin duplicar.
3. En el emulador local, dos ejecuciones de `--apply` dieron **52/52 idénticos, 0 conflictos, 0 extras**. `scripts/qa-cms-emulator.ps1` construyó 71 páginas y luego probó edición de precio y descripción, creación, despublicación, fichas y sitemap.
4. El plan de producción debe usar un migrador separado con credenciales de alcance mínimo, `dry-run`, respaldo actualizado, revisión humana de cada conflicto y autorización explícita. Este repositorio **no** contiene un comando capaz de escribir en Firestore de producción.

## Publicación definitiva y rollback

**Gate previo:** revisar reglas reales y claim admin; validar respaldo raw fresco, IDs/URLs/precios/copy aprobados, 52/52; repetir reglas y E2E en emulador; revisar teléfono real; confirmar que el workflow programado puede desplegar y que el repositorio tiene cuota suficiente. El despliegue de `firestore.rules`, la asignación de claims, la migración real, el merge y la variable `CATALOG_CMS_ENABLED=1` requieren aprobación explícita. El panel de producción necesita además habilitar su guardia de escritura tras verificar ese corte; no basta con activar la variable de build.

**Rollback:** desactivar la variable `CATALOG_CMS_ENABLED`, detener el cron, volver a desplegar el último commit estable de `main` y restaurar los documentos desde el respaldo revisado solo si hubo escrituras reales. No ejecutar restore a ciegas: primero comparar versiones y conservar los cambios posteriores. Las páginas de Pages existentes permanecen si un build falla.

## Revisión local por Wi-Fi

Requiere Node >=22.19 y Java >=11 en `PATH`. En una terminal: `npx --yes firebase-tools@14.20.0 emulators:start --only auth,firestore --project demo-cristal-catalog --config firebase.wifi.json`. En otra, definir `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, `GCLOUD_PROJECT=demo-cristal-catalog` y `CATALOG_CMS_ENABLED=1`; ejecutar `node scripts/create-dev-admin.mjs`, `node scripts/migrate-catalog.mjs --apply` y `npm run build`. Antes del build, guardar una copia de `src/data/generated/services.public.json`; restaurarla después para no dejar el snapshot v2 de prueba en el árbol. Finalmente ejecutar `node node_modules/astro/bin/astro.mjs preview --host 0.0.0.0 --port 4321`. La cuenta de prueba se guarda en `.local/catalog-migration/dev-admin.json` y nunca se publica.

En esta máquina la URL `http://192.168.1.6:4321/admin/?emulator=1` respondió HTTP 200, al igual que la categoría pública. El emulador y el preview escuchan en la LAN solo durante esta revisión. El perfil Wi-Fi de Windows es **Public** y la creación de una regla de entrada acotada a `192.168.1.0/24` para puertos 4321, 8080 y 9099 devolvió **acceso denegado**; alguien con permisos de administrador debe habilitar esos puertos si el teléfono no conecta. La prueba desde un teléfono físico aún no ocurrió. Al terminar, detener preview y emuladores y cerrar los puertos si se abrieron.

## Seguridad, límites y costes

- `firestore.rules` permite lectura pública solo de servicios activos; borradores e historial requieren claim `admin`. Bloquea borrado físico, cambio de slug/categoría y versiones no consecutivas. Se verificaron rechazo de visitante, usuario común, cambios inválidos y acceso privado en emulador. Los permisos reales desplegados siguen sin auditar.
- El render Astro escapa texto y las imágenes del snapshot CMS aceptan solo URLs HTTPS. El editor usa `textContent` para la vista previa. No se admite HTML enriquecido.
- El cron hace aproximadamente 96 builds/día y 52 lecturas de documentos por build: **4.992 lecturas/día** más las del Admin. Es un cálculo de volumen, no una factura. La cuota gratuita publicada para Firestore Standard es de 50.000 lecturas/día; el gasto real depende de otras lecturas y del plan/proyecto. GitHub indica que Actions con runners estándar es gratis en repos públicos; en repos privados depende del plan. Las ejecuciones programadas pueden retrasarse.
- El sitio CMS no hace lecturas Firestore por visitante en las categorías probadas; antes había consulta cliente por categoría. No se midieron Core Web Vitals ni caché CDN real. El HTML estático conserva la versión anterior si falla Firestore, el build o la publicación, y el cambio siguiente se intentará en el cron posterior.
- Las imágenes se gestionan por URL HTTPS; no hay carga de archivos ni optimización automática de imágenes. La vista previa del panel es una aproximación de tarjeta, no una renderización exacta de toda la página.
- La auditoría npm posterior a las actualizaciones compatibles informa 13 avisos (7 moderados, 6 altos) en dependencias de desarrollo, principalmente transitivas de Firebase. `npm audit --omit=dev` informa 0, pero este sitio usa Firebase en el panel web y ese filtro no demuestra ausencia de riesgo en el navegador. No se aplicó `npm audit fix --force` porque propone cambiar Firebase a una versión mayor incompatible con esta implementación. Astro queda fijado en 7.3.5 para Node >=22.19.
- Estado del gate: **PARTIAL_LOCAL**. Se probaron lógica, reglas, build y Chrome local; faltan QA en teléfono físico, regla de firewall Wi-Fi (Windows devolvió acceso denegado), auditoría de Rules/claims reales y ensayo de Actions/Pages remoto. No se hizo merge, despliegue ni escritura en producción.

Referencias de costes y programación: [cuotas de Firestore](https://firebase.google.com/docs/firestore/pricing), [Actions en repos públicos y privados](https://docs.github.com/en/actions/concepts/billing-and-usage), [demoras posibles del cron](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows). Para pruebas de autorización se usa la [biblioteca oficial de Rules Unit Testing](https://firebase.google.com/docs/rules/unit-tests).

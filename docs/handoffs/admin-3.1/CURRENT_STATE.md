# Estado técnico actual de Admin 3.0

## Arquitectura y despliegue

El sitio público es Astro 7 estático en GitHub Pages. `admin/index.html`, `admin/styles.css`, `admin/admin-styles-addon.css` y `admin/app.js` constituyen la interfaz administrativa sin framework adicional. `scripts/sync-admin.mjs` copia los archivos JS/HTML/CSS de `admin/` a `public/admin/` en `predev` y `prebuild`; **editar `admin/`, no la copia generada**. `public/admin/` no está versionado. `astro.config.mjs` fija el dominio `cristal-sagrado.com` y permite `BASE_PATH` para previews.

`package.json` exige Node >=22.19.0. El import map de `admin/index.html` usa Firebase Web SDK 10.14.1 desde Google; el build usa `firebase` 10.x, `firebase-admin` 14.x, Astro 7.3.5 y `@firebase/rules-unit-testing`. No hay librería de componentes ni necesidad de introducirla para este trabajo.

La publicación de código en `main` dispara `.github/workflows/pages-deploy.yml`, que compila y despliega a `gh-pages`. El mismo workflow revisa Firestore en cron cada 15 minutos cuando `CATALOG_CMS_ENABLED=1`. `.github/workflows/pages-preview.yml` se dispara por PR y por ramas `patch/**`; **un push directo de la rama `feat/admin-3.1-professional-polish` no dispara esos workflows**, pero abrir una PR sí activa una preview. Revalidar los triggers antes de publicar.

## Autenticación y acceso

`admin/app.js` inicializa una sola instancia de Firebase, usa `signInWithEmailAndPassword` y escucha `onAuthStateChanged`. `admin/auth-access.js` exige correo permitido y claim booleano `admin: true`; `admin/config.js` contiene la configuración web pública y la lista permitida. El proyecto real es `casa-minndara`. El modo `?emulator=1` o `?emulator=2` solo funciona en hosts locales/LAN y cambia a `demo-cristal-catalog`. La sesión real de ambos administradores fue confirmada por ellos; Cloud no debe obtener ni copiar sus contraseñas.

El panel lee el manifiesto `catalog-revision.json`. `cmsWriteAvailable()` en `admin/app.js` requiere sesión administrativa y, en producción, `snapshotVersion === 2` y `cmsWritesEnabled === true`. La interfaz deshabilita controles si el catálogo no está listo. **Los controles deshabilitados no sustituyen las reglas de Firestore**; `firestore.rules` gobierna los permisos reales.

## Datos, borradores y publicación

`admin/catalog-cms.js` contiene `validateDraft`, `saveDraft`, `publishDraft`, `discardDraft`, `changePublication`, `reorderServices`, `restoreVersion`, `listHistory` y `loadDraft`. Los documentos publicados están en `services/{id}`. Los borradores privados están en `serviceDrafts/{id}`; las rutas estables, en `servicePaths/{category}_{slug}`; el historial, en `serviceHistory/{id}/versions/{version}`. Guardar un borrador no cambia la web. Publicar incrementa la versión y escribe historial de forma transaccional. Restaurar una versión crea primero un borrador, que se revisa y publica. La URL publicada no se edita desde el formulario.

`scripts/sync-public-services.mjs` consulta solo campos públicos. Con `CATALOG_CMS_ENABLED=1` genera snapshot v2 en `src/data/generated/services.public.json`. `src/lib/public-services.js` aplica la allowlist pública; `src/lib/seo-services.js` calcula las rutas. Astro genera tarjetas, fichas, metadatos y sitemap. `scripts/catalog-revision.mjs` calcula SHA-256 del contenido público ordenado, registra versiones/IDs en el manifiesto y compara con la web antes de un rebuild programado. En Admin, `loadDashboard()` y el listado muestran la diferencia entre documento publicado en Firestore y versión efectivamente desplegada. No sustituir este mecanismo por un mensaje de éxito inmediato.

## Superficies administrativas

- `admin/index.html`: topbar, sidebar con Inicio/Trabajos/categorías, dashboard, filtros, listado, editor, vista previa, barra de acciones, diálogo de historial y login.
- `admin/app.js`: navegación, autenticación, consulta por categoría, caché en memoria, filtros locales, renderizado seguro con `textContent`, editor, preview y avisos. `renderCachedServices()` crea las tarjetas; `openEditService()` precarga el formulario; `updateServicePreview()` carga HTML/CSS públicos en un iframe sandbox y modifica solo su DOM en memoria.
- `admin/styles.css` y `admin/admin-styles-addon.css`: estilos actuales. Hay reglas duplicadas y sucesivas sobre `:root`, sidebar, tarjetas, modal/editor y responsive. El addon termina definiendo el editor de página completa. Consolidar con cuidado y comprobar que `sync-admin.mjs` sigue copiando el CSS resultante.
- `admin/service-form-helpers.js`: normalización del formulario, slug y vista de texto del mensaje de WhatsApp. `admin/auth-access.js` separa diagnóstico de autenticación/autorización.

## Funciones y contratos que no deben perderse

Login/logout, lectura de los 52 trabajos, creación, duplicación, borrador, publicación, despublicación, archivado, historial, restauración, reordenamiento, búsqueda local, filtro de estado, preview de tarjeta/ficha móvil/escritorio, comparación con la web, enlace público y estados de sincronización. Mantener los IDs del HTML usados por `app.js` y por `scripts/qa-admin3-browser.mjs`. No cambiar las colecciones, URLs ni el contenido comercial. La preview no ejecuta Umami, WhatsApp ni scripts del sitio público.

## Problemas y riesgos observados

- El listado móvil comprime navegación, etiquetas, precios y botones; el menú «Más acciones» se expande dentro de la tarjeta y puede desplazar contenido.
- El editor muestra un título genérico y el precio aparece después de varios bloques de texto. La barra persistente y los cuatro modos de preview necesitan una jerarquía más clara.
- Hay estilo base oscuro/violeta y override bordó en archivos separados, con especificidad y breakpoints superpuestos. Existe un script inline en `admin/index.html` que llama `.close()` sobre una sección; `app.js` ya controla el cierre. Verificar y eliminar duplicación solo con prueba de regresión.
- El dashboard tiene saludo fijo «Hola, Lucía» también para Diego; la topbar muestra el correo completo. Los estados y acciones dependen de texto pequeño.
- La prueba real de publicación y restauración desde el panel público sigue pendiente en el [informe de producción](../../ADMIN_3_PRODUCTION_REPORT_2026-12-07.md). Codex Cloud **no debe** intentar cerrarla escribiendo en producción. La aceptación personal de Lucía también está pendiente.

## Línea base de pruebas

En el corte previo se informó `npm test` 70/70, cuatro suites aisladas de emulador aprobadas (reglas, CMS, reordenamiento y transacción/rollback), build CMS v2 de 72 páginas, `test:build` para 52 fichas y HTTP público de 52 tarjetas/fichas/sitemap. En esta máquina `core.autocrlf=true` convirtió `services.public.json` a CRLF: sus bytes daban SHA-256 `b164570f…`, mientras que al normalizar LF daban el hash esperado `f135837c…`. Así, la primera corrida dio 68/70; con el mismo contenido y LF, `npm test` dio 70/70 con Node 22.19.0. No se modificó copy ni hash esperado. Las capturas de [baseline/](baseline/) proceden de un emulador demo o del login público vacío y no equivalen a teléfono físico ni sesión productiva autenticada.

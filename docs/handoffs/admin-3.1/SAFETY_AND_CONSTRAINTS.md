# Seguridad y límites de Admin 3.1

Este trabajo es **solo refinamiento frontend**. El aislamiento de pruebas y la protección del CMS tienen prioridad sobre la velocidad de implementación.

## Prohibiciones

- No leer ni escribir Firestore de producción desde las pruebas de Cloud. No realizar migraciones, no ejecutar `scripts/cutover-catalog-production.mjs`, ni apuntar emuladores al proyecto `casa-minndara`.
- No cambiar `firestore.rules`, autenticación, custom claims, credenciales, colecciones, documentos, IDs, esquema, historial, variables `CATALOG_*` ni permisos.
- No cambiar el sistema de publicación, GitHub Actions, integración Astro, rutas/SEO públicos, Umami, WhatsApp, libros ni copy comercial, salvo un defecto demostrado que impida el refinamiento y sea aprobado por el propietario.
- No copiar perfiles de navegador, tokens, respaldos privados ni el directorio ignorado `.local/` de esta computadora a Cloud o GitHub. No incorporar secretos ni cuentas reales a fixtures o capturas.
- No realizar merge a `main`, no escribir `gh-pages`, no desplegar a producción. Un push de la rama de trabajo está autorizado para el handoff; verificar antes los triggers. Abrir una PR puede generar preview y debe hacerse dentro del flujo de revisión, nunca confundirse con producción.
- No ejecutar pruebas de escritura sobre el proyecto Firebase real. Todas las escrituras de QA deben utilizar exclusivamente `demo-cristal-catalog` en Auth/Firestore Emulator local o Cloud.

## Datos y capturas

Usar exclusivamente cuenta ficticia `lucia-dev@example.test` en el emulador y contenido sintético o el catálogo **ya público y aprobado** en `docs/ADMIN_3_APPROVED_CATALOG.json`. Este último no contiene un respaldo privado de Firestore. Revisar cada captura antes de versionarla: sin emails reales, contraseñas, tokens, URLs privadas o contenido de borradores reales. Las capturas de `baseline/` usan la cuenta demo o la pantalla de login vacía.

## Al editar la interfaz

Conservar la distinción entre borrador, publicación en Firestore y despliegue efectivo. Los botones deshabilitados no sustituyen el control de permisos del servidor. El preview debe seguir cargando el HTML/CSS públicos sin ejecutar sus scripts ni enviar eventos de analítica/WhatsApp. Los diálogos deben impedir publicaciones accidentales. Mantener la búsqueda local sin consultas Firestore por pulsación. No ocultar condiciones comerciales relevantes de las superficies públicas.

## Condición de parada

Si una prueba de Cloud requiere credenciales reales, un cambio de esquema/reglas o una escritura productiva, detener ese paso y documentar el bloqueo en `PROGRESS.md`. Continuar las tareas visuales y las pruebas aisladas que no dependan de él. La revisión y aprobación humana preceden a cualquier merge o despliegue.

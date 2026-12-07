# Admin 3.1 — informe consolidado (7/12/2026)

## Cambios

Se añadió una capa visual `admin/polish.css`: paleta bordó y dorado, superficies, tipografía, espacios, tarjetas, navegación, formularios, botones, foco, estados, editor y preview. El listado ahora prioriza nombre, precio y estado; «Más acciones» es un control compacto con nombre accesible. El editor muestra el nombre del trabajo, ubica precio y duración al principio y distingue visualmente guardar borrador de publicar. Se retiró el cierre inline duplicado del editor, que intentaba llamar `.close()` sobre una sección.

Archivos de producto: `admin/index.html`, `admin/app.js`, `admin/polish.css`. Prueba: `scripts/qa-admin3-browser.mjs` elige 8080 o 18080 según el modo demo. `.gitattributes` fija LF para `src/data/generated/services.public.json`, porque su hash editorial se calcula por bytes. Se preservó el contenido comercial y la arquitectura CMS.

## Comparación y decisiones

Antes: tarjetas densas, «Más acciones» extendía la tarjeta, precio abajo, título genérico en editor, botón de borrador visualmente dominante y CSS con colores dispares. Después: tarjetas en grilla con menú flotante, precio destacado, título contextual, acciones diferenciadas y una capa de tokens coherente. La nueva hoja agrega CSS sin dependencia externa; se eligió para evitar modificar reglas antiguas en muchos puntos y conservar el flujo existente. Las seis imágenes de `docs/handoffs/admin-3.1/baseline/` documentan el estado anterior. **Faltan capturas sanitizadas del resultado autenticado**; no se afirma comparación visual validada con navegador.

## Pruebas

| Comprobación | Resultado |
| --- | --- |
| Node | 22.19.0 mediante `npx node@22.19.0` |
| Suite general | 70/70 PASS con snapshot LF |
| Causa de los dos fallos iniciales | `core.autocrlf=true` creó CRLF en Windows; el hash LF coincide con el esperado. Se fijó `eol=lf` sin cambiar texto ni hash. |
| Sintaxis JS y `git diff --check` | PASS |
| Build Astro aislado | PASS, 72 páginas. `FIRESTORE_EMULATOR_HOST=127.0.0.1:19999` forzó uso del snapshot versionado sin acceder a producción. |
| Sitio generado | PASS: 52 fichas y 72 URLs únicas con `scripts/qa-built-seo.mjs`. |
| Emulador y browser QA con escrituras | PENDIENTE. Firebase CLI 14.20.0 devolvió `No emulators to start` con configuración demo y `firebase.json`; no se realizaron escrituras de prueba. |
| Capturas nuevas y revisión visual de anchos | PENDIENTE. La invocación automatizada de Chrome fue rechazada por la revisión automática de herramientas. |

## Gates

| Gate | Estado |
| --- | --- |
| `PASS_ADMIN_VISUAL_POLISH` | PENDIENTE de inspección visual autenticada |
| `PASS_ADMIN_RESPONSIVE` | PENDIENTE de 320/390/768/1024/1440 px en navegador |
| `PASS_ADMIN_FUNCTIONAL_REGRESSION` | PARCIAL: 70 tests pasan; falta navegador y emulador |
| `PASS_CMS_INTEGRITY` | PARCIAL: build y 52 fichas pasan; falta interacción aislada de borrador/publicación/historial/reordenamiento |
| `READY_FOR_LUCIA_REVIEW` | PENDIENTE hasta cerrar los anteriores |
| `PASS_LUCIA_ACCEPTANCE` | PENDIENTE de revisión personal |

## Revisión local pendiente

Usar Node >=22.19, `npm ci` y la configuración demo de emuladores de `docs/handoffs/admin-3.1/TESTING.md`. Abrir `http://127.0.0.1:4322/admin/?emulator=2` con la cuenta ficticia creada por `scripts/create-dev-admin.mjs`. Revisar listado, editor, barra, preview, menú y estados en 320/390/768/1024/1440 px; ejecutar `scripts/qa-admin3-browser.mjs` en modo 2, ahora con puerto 18080 parametrizado. No usar credenciales ni Firestore productivos. Registrar las capturas sanitizadas y el resultado antes de aprobar gates o solicitar revisión de Lucía.

No se hizo push, merge ni despliegue.

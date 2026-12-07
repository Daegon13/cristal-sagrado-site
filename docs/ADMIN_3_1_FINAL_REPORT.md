# Admin 3.1 — resultado local del 7/12/2026

**Estado: implementación local preparada; validación visual bloqueada.** No se declara `PASS_ADMIN_VISUAL_POLISH`, `PASS_ADMIN_RESPONSIVE` ni `READY_FOR_LUCIA_REVIEW` hasta disponer de capturas reales y revisión autenticada en navegador. No se hizo push, merge, despliegue, migración ni modificación de Firebase de producción.

## Correcciones realizadas

- Se formatearon `styles.css`, `admin-styles-addon.css` y `polish.css`. Se retiró la regla móvil de imagen que forzaba 100 % de ancho y se corrigieron los selectores de inputs en las tres capas. La regla final `[hidden] { display: none !important; }` evita que los estilos de grid, flex y botones muestren controles ocultos.
- La navegación marca un solo elemento activo: Inicio, Trabajos o la categoría elegida. Se añadieron iconos SVG locales para navegación, categorías, nuevo trabajo, editar, ver web, guardar, publicar y más opciones.
- El dashboard muestra cifras con jerarquía e iconos, estado de sincronización destacado y accesos directos a las cuatro categorías. Las tarjetas muestran por separado estado del trabajo, estado de la web, borrador pendiente y destacado. La cuadrícula ocupa el ancho completo cuando falta imagen y alinea las acciones al pie.
- Se mejoraron los controles de vista previa, el mensaje de carga y las notificaciones. Los menús secundarios cierran con Escape, clic fuera y al elegir una acción. Mientras se guarda o ejecuta una acción administrativa, los controles pertinentes quedan deshabilitados y un segundo envío se ignora.
- No se cambió el contenido comercial ni el modelo de datos del catálogo.

## Entorno aislado y URL de revisión

La URL funcional es **http://127.0.0.1:4323/admin/?emulator=2**. Abrirla en un navegador de esta máquina. La cuenta ficticia de Auth está en `.local/catalog-migration/dev-admin.json`; la contraseña no debe copiarse a capturas, logs ni mensajes. El servidor de vista previa de Astro en 4323 y los emuladores siguen activos para esta revisión. Auth escucha en `127.0.0.1:19099` y Firestore en `127.0.0.1:18080`, con proyecto `demo-cristal-catalog`.

La URL de Astro dev en el puerto 4322 devuelve 404 para `/admin/` y no debe usarse para esta revisión. El build servido por `astro preview` sí devuelve el panel correctamente. La configuración local operativa está en `.local/admin31-project/firebase.json`, con una copia local de `firestore.rules` dentro del mismo directorio. El fallo `No emulators to start` se debió a que PowerShell separó `auth,firestore` cuando se pasó sin comillas. Tras usar `--only 'auth,firestore'`, Firebase CLI 14.20.0 detectó ambos emuladores; la configuración anterior en `.local/firebase-admin31.json` fallaba porque `../firestore.rules` quedaba fuera del directorio del proyecto. Se usó Java 17 del JBR de Android Studio; el Java predeterminado era 8.

Para reiniciar los emuladores en PowerShell desde la raíz del repositorio:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
npx --yes firebase-tools@14.20.0 emulators:start --only 'auth,firestore' --project demo-cristal-catalog --config .local/admin31-project/firebase.json
```

El build local se ejecutó con `GCLOUD_PROJECT=demo-cristal-catalog`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:18080`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:19099`, `CATALOG_CMS_ENABLED=1` y `CATALOG_ADMIN_WRITES_ENABLED=1`. El snapshot versionado `src/data/generated/services.public.json` fue restaurado después del build; solo `dist/`, ignorado por Git, contiene el snapshot demo para la revisión.

## Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `scripts/sync-admin.mjs` | Copió 9 archivos. Hash SHA-256 idéntico para `admin/polish.css`, `public/admin/polish.css`, `dist/admin/polish.css` y CSS servido por HTTP. |
| Panel, CSS y manifiesto locales | HTTP 200 en 4323. El HTML enlaza `polish.css` y contiene el sprite SVG. Esto comprueba entrega HTTP, no aplicación visual en navegador. |
| Suite general final con Node 22.19.0 | 70/70 PASS. |
| Build aislado con Firestore demo | PASS: 72 páginas. |
| `scripts/qa-built-seo.mjs` | PASS: 52 fichas de trabajo y 72 URL únicas. |
| Sintaxis de `admin/app.js`, formateo CSS y `git diff --check` | PASS. Las advertencias de `core.autocrlf` no son errores de diff. |
| Login, navegación, menú, editor, vista previa y operaciones CMS en navegador | **Bloqueado**: la política de herramientas rechazó el inicio de Chrome. No se ejecutó `scripts/qa-admin3-browser.mjs` ni se hicieron escrituras de prueba desde el navegador. |
| Anchos 320, 390, 768, 1024 y 1440 px | **Pendiente de inspección real**. El CSS y el build no prueban ausencia de desborde ni calidad visual. |

## Capturas antes y después

Las imágenes anteriores existentes son referencias históricas. No se generaron ni adjuntaron capturas posteriores de este código porque Chrome fue bloqueado por la política de herramientas. Para completar la comparación hay que capturar el panel autenticado en 4323, ocultando correo y contraseña, y verificar los cinco anchos pedidos.

| Vista | Referencia anterior disponible | Captura posterior |
| --- | --- | --- |
| Dashboard | `docs/visual-qa/admin2-after-home-mobile.jpg` (histórica) | Pendiente |
| Listado escritorio | `docs/visual-qa/cms-admin-desktop.jpg` (histórica) | Pendiente |
| Listado móvil | `docs/handoffs/admin-3.1/baseline/list-mobile-390.jpg` | Pendiente |
| Editor escritorio | `docs/handoffs/admin-3.1/baseline/editor-desktop-1440.jpg` | Pendiente |
| Editor móvil | `docs/handoffs/admin-3.1/baseline/editor-mobile-390.jpg` | Pendiente |
| Vista previa | `docs/handoffs/admin-3.1/baseline/preview-mobile-390.jpg` | Pendiente |
| Menú de acciones | `docs/visual-qa/cms-admin-mobile-actions.jpg` (histórica) | Pendiente |
| Inicio de sesión | `docs/handoffs/admin-3.1/baseline/auth-desktop-1440.png` y `auth-mobile-390.png` | Pendiente |

Al revisar manualmente, comprobar las tarjetas con y sin imagen, alineación de acciones, chips de estado, `hidden`, navegación de un solo activo, preview, notificaciones, Escape, clic fuera, selección del menú y bloqueo de envíos repetidos. Solo una revisión con capturas reales puede cerrar los gates visuales y funcionales del navegador. No se usó producción como alternativa.

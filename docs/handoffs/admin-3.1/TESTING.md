# Pruebas reproducibles en Linux / Codex Cloud

Todos los comandos se ejecutan desde la raíz del repositorio. **Las escrituras se permiten únicamente en el proyecto ficticio `demo-cristal-catalog` con emuladores en loopback**. No se requieren credenciales reales ni el respaldo privado de `.local/`. Separar terminales para emuladores, Astro y navegador.

## Preparación y pruebas sin emulador

Requisitos: Node >=22.19 (`.nvmrc`), npm, Java 17+ (preferible 21 para Firebase CLI), navegador Chromium/Chrome reciente y espacio para dependencias. Con `nvm`:

```bash
nvm install
nvm use
node --version
npm ci
npm test
git diff --check
```

Guardar salida y conteo real en `PROGRESS.md`. En Windows con `core.autocrlf=true`, el snapshot se convirtió a CRLF y dos tests de hash dieron 68/70. Con LF y Node 22.19.0, pasaron 70/70. `.gitattributes` fija LF para ese archivo; no alterar copy ni hash editorial. `npm run build` depende de Firestore si `CATALOG_CMS_ENABLED=1`; ejecutar el build CMS con el emulador preparado abajo. `npm run test:build` comprueba el sitio generado, incluidas las fichas.

## Emulador y cuenta ficticia

Crear un archivo ignorado por Git en `.local/` con reglas locales y puertos del modo demo `?emulator=2`:

```bash
mkdir -p .local
cat > .local/firebase-admin31.json <<'JSON'
{
  "firestore": { "rules": "../firestore.rules" },
  "emulators": {
    "auth": { "host": "127.0.0.1", "port": 19099 },
    "firestore": { "host": "127.0.0.1", "port": 18080 },
    "ui": { "enabled": false }
  }
}
JSON
npx --yes firebase-tools@14.20.0 emulators:start --only auth,firestore --project demo-cristal-catalog --config .local/firebase-admin31.json
```

En otra terminal, antes de ejecutar cualquier script, fijar y comprobar:

```bash
export GCLOUD_PROJECT=demo-cristal-catalog
export FIRESTORE_EMULATOR_HOST=127.0.0.1:18080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:19099
test "$GCLOUD_PROJECT" = demo-cristal-catalog
test "$FIRESTORE_EMULATOR_HOST" = 127.0.0.1:18080
test "$FIREBASE_AUTH_EMULATOR_HOST" = 127.0.0.1:19099
node scripts/create-dev-admin.mjs
node scripts/seed-admin3-public-demo.mjs
```

`create-dev-admin.mjs` crea `lucia-dev@example.test` y una contraseña aleatoria en `.local/catalog-migration/dev-admin.json`; no mostrarla en logs, capturas, PR ni GitHub. `seed-admin3-public-demo.mjs` exige un emulador vacío y copia únicamente los 52 trabajos **públicos aprobados** del repositorio. Para repetir desde cero, reiniciar el emulador sin importar un export previo y volver a crear cuenta/seed. Este seed no usa `scripts/migrate-catalog.mjs`, que requiere un backup privado no disponible en Cloud.

## Build, sitio generado y servidor

En la misma terminal con variables del emulador:

```bash
export CATALOG_CMS_ENABLED=1
export CATALOG_ADMIN_WRITES_ENABLED=1
npm run build
npm run test:build
```

Comprobar que `dist/admin/index.html`, `dist/catalog-revision.json` y las fichas públicas existen; que el manifiesto local indica `snapshotVersion: 2`, 52 IDs y `cmsWritesEnabled: true`; y que `git diff -- src/data/generated/services.public.json` no contiene contenido inesperado. El build puede actualizar el snapshot público versionado con datos del emulador: revisar el diff y restaurar **solo ese archivo generado** si no es un cambio intencional, sin descartar otros cambios de trabajo. `dist/` y `.local/` están ignorados. El manifiesto local no prueba que Pages se haya actualizado.

Levantar Astro en otra terminal con las mismas variables, o servir `dist/` por `npm run preview`:

```bash
npm run dev -- --host 127.0.0.1 --port 4322
```

Verificar `http://127.0.0.1:4322/admin/?emulator=2`, categorías y fichas. El modo 2 del código apunta a Auth 19099 y Firestore 18080. El modo emulador solo se habilita para `localhost`, `127.0.0.1` y ciertas direcciones LAN privadas; un hostname de preview de Cloud podría desactivar el modo y apuntar al proyecto real. **No abrir el panel de pruebas en un hostname Cloud sin verificar ese guard.** Usar un navegador dentro de Cloud contra `127.0.0.1` o un túnel que preserve un hostname local. El enlace Wi-Fi y la prueba en teléfono físico solo pueden realizarse en una máquina de la misma red y deben registrarse aparte.

## Pruebas de navegador y capturas

El repositorio incluye `scripts/qa-admin3-browser.mjs`, que usa Chrome DevTools Protocol y la cuenta demo. En un tercer proceso Linux:

```bash
google-chrome --headless=new --no-sandbox --disable-gpu \
  --remote-debugging-port=9235 --remote-allow-origins='*' \
  --user-data-dir="$(mktemp -d)" http://127.0.0.1:4322/
```

Con `QA_EMULATOR=2 QA_ORIGIN=http://127.0.0.1:4322 node scripts/qa-admin3-browser.mjs --visual-only`, el script comprueba login demo, 18 trabajos de magia roja, dashboard, ausencia de desborde en 320/360/390/414/768/960/1024/1280/1440, editor, barra y cuatro previews, y escribe cuatro JPG en `docs/visual-qa/`. Su lista de anchos **no cubre** 375, 480 ni 1920; añadirlos en P12. Revisar las imágenes antes de incluirlas en un commit. Capturar además dashboard, lista escritorio, login, menús, toasts y diálogos que faltan en la línea base.

La ejecución **sin** `--visual-only` hace escrituras en el emulador pero actualmente lee `127.0.0.1:8080` de forma fija. No usar su resultado para P11 con el modo 2 hasta adaptar el puerto según `QA_EMULATOR` y confirmar que todas las URLs apuntan a `demo-cristal-catalog` local. Después ejecutar la regresión de borrador → publicación → versión/despliegue simulado → restauración y verificar que guardar borrador no cambia la página publicada. Usar también las suites de reglas/CMS y el flujo administrativo de `docs/ADMIN_3_E2E_REPORT.md`, siempre con emuladores.

## Matriz funcional y accesibilidad

Con el usuario demo verificar login/logout, categorías, búsqueda y filtros, crear, duplicar, editar, guardar borrador, publicar, despublicar, archivar, reordenar, historial, restaurar, comparar con la web, enlaces públicos y estado de sincronización. Registrar PASS/FAIL y evidencia para cada operación; no declarar PASS por ver solamente el botón. Para errores, desconectar solo el emulador o simular fallo local, sin tocar Firebase real.

Revisar teclado completo, Tab/Shift+Tab/Escape, foco y retorno en diálogos, nombres accesibles de iconos, labels y errores vinculados, regiones vivas de toasts, contraste medido, zoom 200 %, tamaños táctiles, `prefers-reduced-motion` y orientaciones. Se puede usar una auditoría automatizada local disponible en Cloud, pero complementarla con inspección manual; instalar una herramienta adicional solo si se justifica en P10. Comparar carga/tamaño CSS+JS antes y después en el mismo entorno y reportar limitaciones de Chrome Cloud frente a Safari/WebView/teléfono físico.

Al finalizar: detener procesos, no copiar el perfil temporal ni `.local/` a GitHub, revisar `git status --short` y `git diff --check`.

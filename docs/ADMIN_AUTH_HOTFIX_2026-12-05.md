# Hotfix P0: acceso administrativo (2026-12-05)

## Estado y causa

- En el incidente, `main` y la rama local `feat/admin-cms-2.0` apuntaban a `a7361a433d0de5e5babab9fb48ad639fdcaa8cb1`. `gh-pages` apuntaba a `fe6b3e42bd41bcd22846c75a2cd836580305dc4e`. El archivo público `/admin/app.js` coincidía byte por byte con `a7361a4:admin/app.js` (blob Git `e67859ad89a1f72d8724b060006c35e806ebb3ba`). GitHub Actions `Pages - Deploy (prod)` run `47563616024` terminó correctamente.
- El hotfix `a74e3ad` se incorporó a `main` y el workflow `47573280687` terminó correctamente. Se comprobó que el sitio público sirve `app.js`, `auth-access.js`, `index.html` y `styles.css` idénticos a ese commit. Esto verifica el despliegue del código; no acredita el estado de los claims ni el acceso real de las dos cuentas.
- El push autorizado a `main` disparó el workflow de Pages, que ejecuta tests y build, pero no exige un preflight de Firebase Authentication ni de las reglas reales. El nuevo `admin/app.js` exige `claims.admin === true`. Ese prerrequisito no se verificó antes del despliegue. Este es el mecanismo de la regresión.
- El mensaje observado por Lucía puede deberse a un claim ausente o antiguo, o a la comparación sensible a mayúsculas del correo en el código desplegado. El estado real de ambas cuentas todavía no está comprobado. La lista `ALLOWED_EMAILS` contiene ambos correos, pero no acredita permisos en Firebase.
- Las escrituras CMS siguen bloqueadas en la web de producción por `requireCmsWrite()`. El hotfix no modifica el catálogo ni despliega reglas.

## Auditoría pendiente en Firebase

En la auditoría inicial, la sesión de Firebase CLI devolvía HTTP 401 y no había ADC autorizado. Ese bloqueo se resolvió con una nueva autorización de Google el 2026-12-06. El archivo local `firestore.rules` concede a `admin: true` lectura/escritura de borradores, lectura de historial y rutas, escritura de configuración y operaciones sujetas a validación en servicios. Las reglas reales son diferentes.

`scripts/recover-admin-access.mjs` consulta ambas cuentas y la release de reglas de Firestore en `casa-minndara`. Su salida no contiene contraseñas, tokens ni claves. El dry run inicial se detuvo por falta de ADC. El dry run del 2026-12-06 mediante Firebase CLI OAuth terminó correctamente, sin escrituras.

### Diagnóstico real del 2026-12-06

- Diego y Lucía existen en el proyecto correcto, tienen proveedor `password`, están habilitados y, antes de la recuperación, ambos carecían por completo de custom claims. La identidad autorizada de Diego puede leer usuarios y reglas y tiene permiso `firebaseauth.users.update`. Lucía figura con `emailVerified: false`; Diego, `true`. La nueva contraseña de Lucía llega al control del claim según el mensaje observado en el panel.
- La release desplegada `projects/casa-minndara/releases/cloud.firestore` tiene SHA-256 `865daf02f231ae9bdaea857c8ed5075a1d946ee66a1f05f60e6582a6b8a22086`. Solo contiene reglas para `settings` y `services`: lectura pública y escritura para los dos correos administrativos autenticados. No consulta el claim `admin`. No hay otras releases de Firebase Rules en el proyecto. Por tanto, añadir el claim no amplía permisos en estas reglas desplegadas, aunque sí habilitará el panel. El control de escrituras CMS en el frontend continúa deshabilitado fuera del emulador.
- La diferencia entre reglas locales y desplegadas es material. Este hotfix no desplegará reglas ni cambiará el catálogo. Las reglas reales permiten escrituras directas por correo, independientemente del claim; merece una revisión de seguridad separada.
- Ningún UID ni token se guarda en el repositorio. Los UID se verifican en cada ejecución del script y se exigen explícitamente para `--apply`.

### Aplicación autorizada del 2026-12-06

La persona propietaria confirmó que Lucía es administradora y Diego es desarrollador con los mismos privilegios, y autorizó asignar `admin: true` a ambos. El primer intento se detuvo antes de cualquier escritura por un error de validación de argumentos del script (`sha256` incluye dígitos); se corrigió y se repitió el dry run. Después, el script verificó de nuevo proyecto, ambos UID y hash de reglas, guardó un respaldo privado en `.local/auth-recovery/` y asignó `admin: true` a ambos. Una lectura independiente posterior confirmó en las dos cuentas `adminPresent: true`, `adminType: boolean` y `adminTrue: true`; el hash de reglas continuó idéntico. No se modificaron reglas ni catálogo. Falta que ambos prueben una sesión nueva en el panel público para cerrar el gate de acceso real.

## Procedimiento de recuperación

1. En un equipo confiable, usar una identidad administrativa legítima con permisos de lectura de usuarios Firebase Auth y de la release/ruleset de Firebase Rules. Para aplicar, también necesita permiso de modificar claims de Auth. El script acepta ADC mediante `GOOGLE_APPLICATION_CREDENTIALS` o la sesión de Firebase CLI con `--firebase-cli-oauth` y `FIREBASE_TOOLS_AUTH_MODULE` apuntando al `lib/auth.js` de la versión local instalada. Esta última ruta no es una credencial. No compartir archivos ADC, tokens ni su contenido por chat o Git.
2. Ejecutar el dry run: `node scripts/recover-admin-access.mjs --project=casa-minndara --firebase-cli-oauth` (omitir `--firebase-cli-oauth` si se usa ADC). Confirmar para Diego y Lucía: correo, UID, `disabled: false`, `adminPresent`, `adminType` y `adminTrue`. Revisar `RULES_AUDIT`: hash SHA-256, `sameAsLocal` y todas las rutas `matchPaths`; inspeccionar las reglas reales en la consola Firebase antes de dar privilegios. Si las reglas difieren de las locales o cubren otras colecciones, evaluar el alcance primero. No aplicar por inferencia.
3. Obtener autorización explícita para las dos escrituras de producción, con los UID verificados y el hash de reglas anotados. Solo entonces ejecutar: `node scripts/recover-admin-access.mjs --project=casa-minndara --firebase-cli-oauth --apply --confirm-production-write=casa-minndara --expected-diego-uid=UID_DIEGO --expected-lucia-uid=UID_LUCIA --expected-rules-sha256=HASH_AUDITADO` (omitir `--firebase-cli-oauth` si se usa ADC). Si Lucía continúa con `emailVerified: false` y la persona propietaria confirma su identidad, añadir `--ack-lucia-unverified`; también puede verificarse el correo antes de aplicar. El script vuelve a consultar los UID y las reglas, conserva los claims existentes, omite asignaciones ya presentes y crea un respaldo privado en `.local/auth-recovery/` antes de la primera escritura.
4. Diego y Lucía deben cerrar y abrir sesión en `https://cristal-sagrado.com/admin/` para obtener un token actualizado. Comprobar acceso de ambos, cierre/reingreso y que un usuario sin claim y un visitante anónimo no acceden. Verificar los permisos efectivos de las colecciones con las reglas reales. No habilitar escrituras CMS en este paso.
5. El código del hotfix ya está publicado. Tras cualquier cambio autorizado de claims, comprobar en el administrador público el acceso real de ambas cuentas. La publicación del código no modifica claims ni reglas.

## Rollback

Conservar el **primer** respaldo creado por la aplicación; es el que refleja el estado previo al inicio de la recuperación. Revisar que el archivo siga en `.local/auth-recovery/` y que las cuentas/UID coincidan. Con autorización explícita para revertir, ejecutar `node scripts/recover-admin-access.mjs --project=casa-minndara --firebase-cli-oauth "--rollback=RUTA_DEL_PRIMER_RESPALDO" --confirm-production-write=casa-minndara --expected-diego-uid=UID_DIEGO --expected-lucia-uid=UID_LUCIA` (omitir `--firebase-cli-oauth` si se usa ADC). Las comillas son necesarias si la ruta contiene espacios. El script restaura solo el valor anterior de `admin` para cada cuenta y conserva los demás claims actuales. Si hubo cambios de claims por terceros desde la aplicación, revisar antes de revertir. Cerrar y volver a iniciar sesión para comprobar la reversión. Una falla entre las dos cuentas puede dejar un resultado parcial: usar ese primer respaldo y verificar cada UID.

## Verificaciones locales

- `npm test`: 67/67.
- `npm run build`: 71 páginas, incluidas las 52 fichas de servicio.
- `npm run test:build`: 52 fichas y 71 URL únicas.
- `node scripts/qa-auth-hotfix-browser.mjs`: Chrome local y emuladores, dos cuentas ficticias; visitante sin lecturas privadas; sin claim rechazado; acceso tras cambio de claim e inicio de sesión nuevo; logout; login centrado horizontal y verticalmente a 320/390/1440 px. Captura local ignorada por Git: `.local/auth-recovery/login-390.png`.
- `git diff --check`: sin problemas. No se modificó ningún archivo de catálogo público ni `firestore.rules`.

## Gates

| Gate | Estado | Motivo |
| --- | --- | --- |
| `PASS_AUTH_DIAGNOSIS` | PASS | Ambas cuentas, claims y reglas desplegadas auditados con credencial administrativa legítima. |
| `PASS_AUTH_HOTFIX_LOCAL` | PASS | Tests, build y Chrome local completados. |
| `READY_FOR_AUTH_RECOVERY` | PASS | Dry run, auditoría de reglas, UID y autorización explícita completados; claims aplicados y comprobados. |
| `PASS_PRODUCTION_AUTH_VERIFIED` | PENDIENTE | Claims correctos en Firebase; falta verificar el acceso real de Diego y Lucía en el panel público con sesiones nuevas. |

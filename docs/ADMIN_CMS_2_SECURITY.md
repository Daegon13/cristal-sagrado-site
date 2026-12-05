# Informe de seguridad del CMS 2.0

Revisión de código y emulador del 5 de diciembre de 2026. **No equivale a una auditoría de reglas desplegadas.**

## Controles verificados localmente

- Firebase Auth exige claim `admin` para abrir el panel; la allowlist de correo queda como filtro adicional, no como permiso de escritura. Las Rules exigen el claim para borradores, historial, rutas y escrituras de servicios.
- `services` admite lectura pública solo de documentos activos. Las Rules comprueban tipos, longitudes, moneda, precio, duración, orden, `status` coherente con `active`, versión consecutiva y slug/categoría inmutables.
- Cada creación o actualización de servicio exige que el estado posterior de su historial coincida con el documento nuevo (`getAfter`). El actor del historial debe coincidir con `request.auth.uid`. Se bloquean actualización y borrado de historial y borrado físico de servicios.
- Las escrituras de `publishDraft`, `changePublication` y `reorderServices` son transacciones. El reordenamiento de 20 documentos pasó el límite de reglas en emulador y conservó un borrador pendiente.
- El migrador utiliza precondición `updateTime` para no pisar cambios concurrentes; `--apply` admite únicamente un emulador local de proyecto `demo-`. El texto legacy queda en respaldo e historial privados. La snapshot CMS pública usa una allowlist de campos.
- Astro escapa texto en HTML. La vista previa del panel usa `textContent`. Las imágenes del formulario exigen HTTPS y el snapshot público descarta URLs que no sean HTTPS.

## Pendientes antes de producción

1. Comparar las reglas realmente desplegadas y todas las colecciones existentes; el archivo local no prueba su estado remoto. No desplegar reglas globales sin ese mapa.
2. Verificar los custom claims reales y el acceso de Lucía sin revelar credenciales. El panel de producción permanece de solo lectura.
3. Preparar ejecutor de migración de producción separado, con privilegios mínimos, respaldo fresco, revisión de diferencias y plan de reversión. El Admin SDK puede omitir Security Rules, por lo que la cuenta de migración necesita controles propios.
4. Validar seguridad y tamaño de cada URL de imagen adicional y revisar copy comercial antes de publicarlo. La vista previa local no sustituye revisión editorial.
5. Revisar los 13 avisos de `npm audit`: 7 moderados y 6 altos en dependencias incluidas en la instalación, entre ellas Firebase y Astro. No se aplicó `npm audit fix --force`.
6. Probar concurrencia de dos editores y el modo de error de Pages con un entorno de prueba antes de habilitar escrituras reales.

Las pruebas locales de `catalog-security.emulator.mjs` verificaron rechazo a visitantes y usuarios sin claim, versiones y rutas inválidas, lectura privada y escritura del historial asociada a cada cambio de servicio.

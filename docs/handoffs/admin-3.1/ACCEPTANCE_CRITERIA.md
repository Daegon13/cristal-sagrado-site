# Criterios de aceptación de Admin 3.1

Cada gate requiere evidencia en `docs/ADMIN_3_1_QA_REPORT.md` y referencia en [PROGRESS.md](PROGRESS.md). `PASS` significa que se ejecutó la prueba indicada en esta rama y entorno; no usar resultados históricos como sustituto. Un fallo o una limitación se registra con alcance claro.

| Gate | Condición para PASS | Evidencia mínima |
| --- | --- | --- |
| `PASS_ADMIN_VISUAL_POLISH` | Sistema de diseño consistente, acciones jerarquizadas, dashboard/listado/editor/preview/estados legibles y capturas antes/después revisadas. | `docs/ADMIN_3_1_DESIGN_SYSTEM.md`, auditoría, capturas comparativas, decisión sobre contraste. |
| `PASS_ADMIN_RESPONSIVE` | Sin desborde, recortes, solapes o acciones inaccesibles a 320, 360, 375, 390, 414, 480, 768, 960, 1024, 1280, 1440 y 1920 px; uso móvil cómodo y orientación horizontal comprobada. | Matriz por superficie y ancho, capturas de casos clave, prueba de teclado virtual o limitación declarada. |
| `PASS_ADMIN_ACCESSIBILITY` | WCAG 2.2 AA como objetivo: contrastes, foco visible/lógico, teclado, nombres, labels, errores, estados anunciados, diálogos, zoom, 44 px y movimiento reducido. | Medidas, informe automatizado y recorrido manual con fallos corregidos o justificados. |
| `PASS_ADMIN_FUNCTIONAL_REGRESSION` | En emulador aislado pasan login/logout, categorías, búsqueda/filtros, crear/duplicar/editar, borrador/publicación, historial/restauración, archivar/despublicar/reordenar, enlaces, preview/comparación y errores. | Matriz de pasos, logs de tests y capturas; confirmar puertos del browser QA antes de escritura. |
| `PASS_CMS_INTEGRITY` | Se conservan esquema, reglas, Auth, separación borrador/publicación/web, URLs, contenido comercial, preview fiel y generación de 52 fichas. Ninguna escritura real. | Diff acotado, `npm test`, build+`test:build` con demo, manifiesto local, suites CMS, revisión de rutas y ausencia de cambios en archivos protegidos. |
| `READY_FOR_LUCIA_REVIEW` | Los cinco gates anteriores pasan, PR/documentación/capturas están completos, se conocen limitaciones y hay ruta de revisión usable. | Informe final, hash, enlace PR y preview de revisión si existe, sin afirmar aceptación personal. |

`PASS_LUCIA_ACCEPTANCE` debe permanecer **PENDIENTE** hasta que Lucía pruebe y confirme personalmente la experiencia. Sus diez tareas se enumeran en `REQUIREMENTS.md` §21. Ningún test automático ni la confirmación previa de acceso al listado cierra este gate.

## Cierre técnico y límites

El CMS productivo fue migrado antes de este trabajo y el manifiesto público v2 se observó operativo al preparar el handoff. La prueba real Admin → borrador → publicación → web → restauración está pendiente; Cloud no debe intentar cerrarla con datos productivos. El gate `PASS_CMS_INTEGRITY` de esta PR se refiere a regresión **aislada** y a conservación del contrato, no a una nueva certificación de producción. Una PR puede activar Pages Preview; no equivale a merge ni despliegue productivo. Publicación y merge quedan fuera de este encargo hasta aprobación del propietario.

# Admin 3.1 — handoff para Codex Cloud

> Nota del 7/12/2026: se canceló la transferencia a Codex Cloud. Este directorio queda como especificación histórica de la implementación local. Las instrucciones de inicio remoto ya no aplican.

Este directorio es el punto de entrada para implementar **Professional UI/UX Polish** sobre el administrador existente de Cristal Sagrado. La tarea consiste en mejorar la interfaz cotidiana de Lucía, conservar el CMS y entregar una rama revisable. El texto íntegro del encargo está en [REQUIREMENTS.md](REQUIREMENTS.md).

## Estado de partida verificado

- Repositorio: `Daegon13/cristal-sagrado-site`; rama de trabajo: `feat/admin-3.1-professional-polish`.
- Commit base estable de `main`: `054186b6c1b7a8976db406021ced777d626af01c`. El [workflow de producción](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47753435614) terminó correctamente para ese commit.
- Proyecto Firebase de producción: `casa-minndara`. La migración de 52 trabajos y las reglas CMS v2 se ejecutaron el 7 de diciembre de 2026. La [revisión pública](https://cristal-sagrado.com/catalog-revision.json) se observó con `snapshotVersion: 2`, `cmsWritesEnabled: true`, 52 IDs y commit base indicado arriba. Revalidar al iniciar, porque producción puede cambiar.
- Diego y Lucía confirmaron que acceden al listado tras el cambio de reglas. **La prueba real completa de editar → guardar borrador → publicar → reconstruir web → restaurar sigue sin evidencia cerrada.** No darla por aprobada por el hecho de que el manifiesto indique escrituras habilitadas. Véase [informe del corte](../../ADMIN_3_PRODUCTION_REPORT_2026-12-07.md).
- Esta rama comienza sin modificaciones de producto. El commit de handoff contiene solo documentación y capturas sanitizadas; no incluye credenciales, backups ni datos privados.
- En Windows, `core.autocrlf=true` convirtió el snapshot a CRLF y produjo 68/70 tests. Con LF, el hash coincide y los 70 tests pasan con Node 22.19.0. Detalles en [CURRENT_STATE.md](CURRENT_STATE.md).

## Orden de lectura

1. [SAFETY_AND_CONSTRAINTS.md](SAFETY_AND_CONSTRAINTS.md): límites operativos.
2. [REQUIREMENTS.md](REQUIREMENTS.md): encargo completo, sin recortes.
3. [CURRENT_STATE.md](CURRENT_STATE.md): arquitectura, flujos y puntos de edición.
4. [DESIGN_SPEC.md](DESIGN_SPEC.md): decisiones visuales propuestas.
5. [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): tareas P01–P13 y dependencias.
6. [TESTING.md](TESTING.md): comandos reproducibles para Linux y emuladores.
7. [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md): gates y evidencia exigida.
8. [PROGRESS.md](PROGRESS.md): registro que Codex Cloud debe actualizar durante la implementación.
9. [baseline/README.md](baseline/README.md): origen y límites de las capturas.

## Definición de terminado

Una PR de revisión desde la rama de trabajo debe incluir la interfaz refinada, pruebas funcionales y visuales aisladas, capturas comparativas, informe de contraste/accesibilidad y regresión, métricas de assets y documentación actualizada. No realizar merge ni despliegue hasta revisión y aprobación del propietario. `READY_FOR_LUCIA_REVIEW` puede quedar en PASS con evidencia técnica; `PASS_LUCIA_ACCEPTANCE` exige su confirmación personal.

## Para comenzar en Codex Cloud

1. Abrir este README desde GitHub, comprobar la rama y ejecutar `git status --short --branch` y `git rev-parse HEAD`.
2. Leer los documentos anteriores y el código `admin/index.html`, `admin/styles.css`, `admin/admin-styles-addon.css`, `admin/app.js`, `admin/catalog-cms.js` y `scripts/sync-admin.mjs`.
3. Crear un entorno demo aislado según [TESTING.md](TESTING.md); usar exclusivamente credenciales ficticias del emulador.
4. Completar P01 antes de editar estilos: medir línea base, registrar riesgos y actualizar [PROGRESS.md](PROGRESS.md).
5. Implementar P02–P13 en commits pequeños. Conservar el contrato de los IDs del DOM, los flujos de Auth/Firestore y la vista previa basada en HTML público.

No existe `AGENTS.md` en el repositorio ni en su directorio padre al preparar este handoff. Si apareciera uno después, leerlo antes de cambiar código.

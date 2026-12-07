# Admin 4.0 — Analytics Center

**Fecha:** 7 de diciembre de 2026 (America/Montevideo)
**Rama:** `feat/admin-4.0-analytics-center`, desde `ffae801` (Admin 3.1 y CMS operativo).
**Estado:** implementación local y propuesta de activación; sin push, despliegue, reglas productivas ni escrituras productivas.

## Arquitectura y reutilización

`Umami API → GitHub Actions con identidad federada → Firestore privado → navegador admin autenticado`.

- `scripts/analytics-snapshot.mjs` consulta y valida tres intervalos (`today`, `days7`, `days30`), compara cada uno con una duración anterior equivalente y escribe IDs estables en `analyticsSnapshots`. La ejecución seca consulta Umami y valida sin inicializar Firebase Admin ni escribir Firestore.
- Se reutilizan `apiGet`, `buildPeriod`, normalización de URL/fechas y `percentChange` de `scripts/weekly-analytics-report.mjs`. El envío semanal de Resend conserva su interfaz y sus definiciones. El cliente Umami ahora limita reintentos de HTTP 429/5xx y usa timeout de 15 segundos.
- `.github/workflows/analytics-sync.yml` queda preparado con horario cada hora, dispatch manual seco por defecto, concurrencia y timeout. La tarea programada solo ejecuta si `ANALYTICS_SYNC_ENABLED=true`; al no subir esta rama, no se activa. `ANALYTICS_MIN_INTERVAL_MINUTES` permite espaciar sincronizaciones entre 60 y 1440 minutos sin cambiar el cron.
- `admin/analytics-center.js` lee exclusivamente documentos concretos tras la verificación de admin. Inicio lee solo `days7`; la sección carga el período y `_status` al abrirse. «Actualizar» vuelve a leer Firestore desde el servidor; nunca inicia Actions ni consulta Umami desde el navegador.
- La navegación mantiene Inicio, Trabajos, categorías y Estadísticas web. Un módulo futuro del Registro puede agregarse como otra entrada y ruta, sin acoplar sus datos, autenticación ni base a los snapshots analíticos.

## Esquema y significado de métricas

Cuatro documentos como máximo: `analyticsSnapshots/today`, `days7`, `days30`, `_status`. Los tres primeros usan `schemaVersion: 1`, `period`, `timezone`, `startAt`, `endAt`, límites del período anterior, `generatedAt`, `lastSuccessAt`, `status`, `totals`, `comparison`, `events`, `segmentedEvents`, `comparableEventRoutes`, `series`, `sources`, `sourceDenominator`, `pages`, `devices`, `campaigns`, `campaignLeads` y `unavailable`. `_status` guarda `state`, `intervalMinutes`, `lastAttemptAt` y `lastSuccessAt` de la sincronización. No hay historial de visitantes ni identificadores personales.

| Dato | Procedencia y alcance |
| --- | --- |
| Visitantes, visitas y páginas vistas | Totales de `/stats` solicitados para cada intervalo completo o parcial. Visitantes únicos nunca se obtienen sumando días. |
| Clics hacia WhatsApp | Evento `wa_outbound`: intentos de abrir la aplicación, no mensajes recibidos, clientes o ventas. `wa_direct_outbound` y `wa_guided_outbound` se muestran separados y **no** se suman al global. |
| Variación | Diferencia y porcentaje calculados contra un intervalo anterior de igual tiempo transcurrido. Si la base es cero, porcentaje no disponible. Hoy se compara con la misma parte de ayer. |
| Serie | `/pageviews` proporciona páginas vistas y sesiones; `/events/series` proporciona eventos por hora o día. Visitantes únicos por día se marcan «No disponible». Los subtipos directos/guiados se excluyen del agregado temporal de eventos para evitar duplicar el global. |
| Fuentes | Clasificación de referrers de Umami en Instagram, Facebook, Google, directo, otros y desconocido. El porcentaje usa la suma de **vistas con referrer recuperado**, no visitantes únicos ni todas las visitas. No se atribuye tráfico directo a Instagram. |
| Páginas, dispositivos, campañas | Rankings agregados de vistas de `/metrics` y `/utm/metrics`. Campaña y clic hacia WhatsApp solo se relacionan cuando Umami devuelve campaña en el evento. Origen individual de campaña se marca «No disponible» porque no existe un cruce fiable en este snapshot. |

Los nombres de métricas/URLs se filtran con la normalización privada del reporte semanal: se eliminan parámetros y fragmentos, etiquetas que parezcan datos personales y filas de tamaño excesivo. El script valida totales, arrays, series y tamaño antes de guardar. Si Umami falla, el documento válido anterior se conserva; `_status` registra el error por separado. No se generan archivos de estadísticas en `public/`, `dist/` ni `gh-pages`. El panel usa `textContent` para datos de Firestore.

## Seguridad y credenciales

`firestore.rules` propone `get` solo para claim `admin: true` y los cuatro IDs permitidos; deniega `list` y todas las escrituras de cliente. El test de emulador comprobó admin autorizado, anónimo y usuario sin claim, denegación de listados y de crear/editar/borrar incluso como admin. Las reglas del CMS no se ampliaron.

El Firebase Admin SDK omite Security Rules: la protección del escritor requiere **Workload Identity Federation** con proveedor OIDC restringido a `Daegon13/cristal-sagrado-site`, rama `main`, workflow `analytics-sync.yml` y environment `analytics-production`; una cuenta de servicio nueva dedicada, sin clave descargable, con rol personalizado de permisos de entidad estrictamente necesarios y sin `delete`, `list`, gestión de IAM ni privilegios administrativos globales. La capacidad de limitar ese rol a esta colección debe revisarse en IAM antes de habilitarlo: las Rules por sí solas no lo limitan. `UMAMI_API_KEY` sigue en GitHub Secrets; URL, website ID, proyecto, proveedor y cuenta de servicio van en variables de entorno. No se copian secretos al repositorio ni al navegador. [Firebase sobre Admin SDK e IAM](https://firebase.google.com/docs/firestore/security/get-started), [Google Auth Action y condiciones OIDC](https://github.com/google-github-actions/auth).

## Carga y coste estimados

Por sincronización: **48 llamadas a Umami** (16 por período), **5 escrituras Firestore** (estado inicial, tres snapshots, estado final) y **1 lectura Firestore** del estado para el control de frecuencia programado. Con 60 minutos y 30 días: **720 jobs, 34.560 llamadas Umami, 3.600 escrituras, 720 lecturas** del sincronizador. La lectura de Lucía suma una por Inicio y dos por apertura/cambio/actualización de período. Solo se conservan cuatro documentos, sobrescritos por ID. El proceso de 90 días se omite para contener llamadas y tamaño.

En un repositorio público, los runners estándar de GitHub Actions no cobran minutos según [GitHub Billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Las escrituras calculadas son 120/día, por debajo de la cuota gratuita publicada para la base predeterminada de Firestore (20.000 escrituras y 50.000 lecturas diarias); otras cargas del proyecto comparten la cuota y deben revisarse antes de activar. [Cuotas Firestore](https://firebase.google.com/docs/firestore/quotas), [precios por encima de cuota](https://cloud.google.com/firestore/pricing). Umami Cloud documenta 50 llamadas por clave cada 15 segundos; el plan y uso reales de esta instalación **no se pudieron comprobar**. La ejecución lanza menos de 50 llamadas, pero el reporte semanal u otros procesos pueden coincidir y provocar 429. Confirmar límite y consumo contratado antes de fijar 60 minutos. [Límite API de Umami Cloud](https://docs.umami.is/docs/cloud/api-key). No se puede prometer coste total cero sin verificar plan, tráfico y cuotas compartidas.

## Pruebas y evidencia

- `npm test`: **75/75**. Incluye rangos en Montevideo, base anterior cero, privacidad, API mock válida, HTTP 401 antes del fan-out, IDs estables y conservación al fallar. El reporte semanal conserva sus tests.
- Emulador Firestore aislado `demo-cristal-analytics-security`: **PASS** para permisos de lectura y escrituras, usando `firebase-tools@13.35.1` y JBR 17. El CLI actual requiere Java 21, no instalado aquí.
- `npm run build` aislado con Firestore de loopback no disponible y snapshot v1 preservada: **PASS**, 72 páginas. `npm run test:build`: **PASS**, 52 fichas (20 blanca, 18 roja, 5 negra, 9 verde). El intento inicial de build con lectura Firestore actual falló por discrepancia de snapshot/copy preexistente; el archivo generado se restauró antes del build aislado. No se validó aquí un build CMS v2 contra la base real.
- Chrome headless con **datos sintéticos identificados**: renderizado de cuatro métricas, selector de gráfico y ancho sin overflow global a 320, 390, 768, 1024 y 1440 px. Capturas completas: [escritorio](visual-qa/admin4-analytics-1440.png) y [móvil](visual-qa/admin4-analytics-390.png). No son pruebas de teléfono físico, Safari ni sesión real de Lucía.
- Auth y Firestore de emulador `demo-cristal-catalog`: **PASS_EMULATOR_AUTH_READ**. Una cuenta demo con claim admin entró al panel real, vio el resumen de 7 días y los tres períodos sintéticos (17, 42 y 3 visitantes), cambió de período y actualizó desde Firestore. `scripts/seed-analytics-emulator.mjs` se niega a escribir fuera de `127.0.0.1:8080` y el proyecto demo. No se tocaron Auth ni Firestore productivos.
- `git diff --check`: **PASS**. No se ejecutaron llamadas reales a Umami ni escrituras productivas.

**Vista local sintética:** `http://127.0.0.1:4324/.local/admin4-analytics-preview.html` mientras esté activo el servidor local; el fixture `.local/` no se versiona ni se publica. Para regenerarlo: `node scripts/qa-analytics-preview.mjs`. El panel real local está en `http://127.0.0.1:4324/admin/` y, sin reglas ni snapshots productivos, no mostrará estadísticas reales.

## Gates

| Gate | Estado |
| --- | --- |
| `PASS_ANALYTICS_DATA_MODEL` | PASS_LOCAL: esquema, validación y cuatro IDs estables. |
| `PASS_ANALYTICS_METRIC_INTEGRITY` | PASS_LOCAL: totales por intervalo, no duplicación de subtipos y comparaciones parciales. API real pendiente. |
| `PASS_ANALYTICS_SECURITY` | PARTIAL: Rules en emulador; IAM y reglas desplegadas pendientes. |
| `PASS_ANALYTICS_SYNC_LOCAL` | PASS_MOCK: no ejecución con Umami real ni WIF. |
| `PASS_ANALYTICS_UI` | PASS_LOCAL: Chrome sintético y lectura autenticada en emuladores. Cuenta productiva pendiente. |
| `PASS_ANALYTICS_RESPONSIVE` | PASS_SYNTHETIC_CHROME a cinco anchos; teléfono físico pendiente. |
| `PASS_CMS_REGRESSION` | PARTIAL: tests, 52 rutas y login demo; edición y publicación CMS no repetidas. |
| `READY_FOR_ANALYTICS_PRODUCTION` | **NO GO** hasta verificar límites Umami, IAM/WIF, Rules y flujo real aislado. |
| `PASS_ANALYTICS_PRODUCTION`, `PASS_LUCIA_ACCEPTANCE` | PENDIENTES. |

## Propuesta única de activación y rollback

Tras revisión humana del código, capturas, límites y gasto compartido: (1) configurar proveedor WIF y cuenta/rol dedicados, proteger el environment y cargar variables/secretos en GitHub sin compartir claves; (2) probar manualmente `workflow_dispatch` seco con la API real y confirmar los 48 resultados sin datos privados; (3) desplegar **solo** el bloque nuevo de Rules tras comparar reglas productivas actuales con este archivo y repetir emulador; (4) autorizar en una misma decisión el merge/despliegue de código, la primera ejecución manual no seca y `ANALYTICS_SYNC_ENABLED=true` con intervalo inicial de 60 minutos; (5) comprobar los cuatro documentos, login real de Lucía, tres períodos, antigüedad, móvil y consumo durante al menos un ciclo; luego declarar producción y aceptación por separado. Los pasos productivos requieren autorización explícita y no se ejecutaron.

Para revertir: desactivar `ANALYTICS_SYNC_ENABLED`, revocar la vinculación WIF o el rol del escritor, volver a la versión anterior de Rules y código admin mediante el procedimiento de despliegue aprobado. Los snapshots privados pueden conservarse durante el diagnóstico y eliminarse después bajo una decisión explícita; el catálogo y el reporte semanal no dependen de ellos. La ausencia de snapshots muestra «Estadísticas todavía no configuradas».

**Commits de implementación:** `9939867` (sincronización y reglas), `901d02e` (interfaz y QA) y `b160133` (límite de serie). Consultar `git log -1` para el commit que incorpora este informe.

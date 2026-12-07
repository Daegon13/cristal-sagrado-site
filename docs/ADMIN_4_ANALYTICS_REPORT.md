# Admin 4.0 — Centro privado de estadísticas

**Actualizado:** 7 de diciembre de 2026 (America/Montevideo). **Estado:** preparación en la rama `feat/admin-4.0-analytics-center`; producción sin cambios por esta tarea.

## Estado y alcance

El punto de partida `cec2172` está íntegro y es descendiente directo de `ffae8019`, que continúa como `origin/main` al consultar el remoto. `gh-pages` continúa en `346cebb8`. Se pasó de la rama local `main` a `feat/admin-4.0-analytics-center` sin alterar los cuatro commits existentes. El workflow de producción de Pages solo responde a push a `main`; un push a esta rama no despliega el sitio. El CMS v2 y sus 52 fichas siguen en la versión pública anterior.

La arquitectura preparada sigue siendo `Umami API → GitHub Actions con WIF → Firestore privado → navegador admin autenticado`. El sincronizador escribe únicamente `analyticsSnapshots/today`, `days7`, `days30` y `_status`. El navegador lee documentos concretos con claim `admin: true`. Las salidas a WhatsApp son intentos de abrir la aplicación; no son mensajes recibidos ni ventas. No se publican snapshots ni datos individuales.

## Consumo comprobado en el código

Se eliminó la lectura de referrers, páginas, dispositivos, campañas y campañas con clic del **período anterior** en cada uno de los tres rangos. Esas cinco respuestas no se usaban para ninguna comparación. Se conserva su lectura para el período actual. La comparación anterior de `wa_outbound` sigue usando eventos reales; visitantes, sesiones y vistas siguen viniendo de `/stats` para cada intervalo exacto. Los rangos `today`, `days7` y `days30` se solapan parcialmente, pero ninguna respuesta de totales o métricas usa límites idénticos: sumar visitantes únicos o restar agregados alteraría el significado. No hay una segunda respuesta idéntica que compartir entre rangos.

| Por sincronización exitosa | Cantidad |
| --- | ---: |
| `/stats`: actual y anterior × 3 | 6 |
| `/metrics` y `/utm/metrics`: seis actuales × 3 | 18 |
| `/metrics?type=event`: anterior × 3 | 3 |
| `/pageviews` y `/events/series`: actuales × 3 | 6 |
| **Total Umami** | **33** |
| Firestore: estado inicial + 3 snapshots + estado final | **5 escrituras** |
| Firestore: control de intervalo de cada ejecución programada | **1 lectura** |

El cron inicial es `17 */3 * * *` (UTC) y el mínimo predeterminado es `180` minutos. `ANALYTICS_MIN_INTERVAL_MINUTES` permite intervalos mayores hasta 1440, en múltiplos efectivos de las tres horas del cron; un intervalo menor exige cambiar también el cron. GitHub Actions puede retrasar una ejecución y el control de intervalo puede omitir la siguiente, por lo que las cifras son **máximos teóricos de ciclos exitosos**, no una promesa de ejecución puntual.

| Horizonte | Jobs programados | Umami, máximo | Firestore, máximo |
| --- | ---: | ---: | ---: |
| Día | 8 | 264 consultas | 40 escrituras + 8 lecturas |
| 30 días | 240 | 7.920 consultas | 1.200 escrituras + 240 lecturas |
| 31 días | 248 | 8.184 consultas | 1.240 escrituras + 248 lecturas |

Una ejecución seca hace 33 consultas y ninguna lectura/escritura Firestore. Una ejecución fallida puede hacer menos consultas, dos escrituras de estado y hasta tres escrituras de snapshots antes del error; conserva los documentos válidos anteriores. El reporte semanal usa la misma API por separado y puede coincidir con un ciclo. Los números anteriores no incluyen las lecturas de Lucía: una en Inicio y dos al abrir, cambiar o actualizar el período. El volumen de Firestore queda bajo las [cuotas publicadas para la base gratuita predeterminada](https://cloud.google.com/firestore/pricing), pero comparte esas cuotas con el CMS.

## Instalación y límites reales

La web pública carga `https://umami-navy-iota.vercel.app/script.js` con el Website ID público `1947cb75-1c90-4694-9dce-56d8ca7c094d`. La variable efectiva `UMAMI_API_BASE` del environment `github-pages` es `https://umami-navy-iota.vercel.app/api`, y existe el secreto `UMAMI_API_KEY` (su valor no fue consultado). La documentación vigente del proyecto describe **Umami self-hosted**, no Umami Cloud. La conexión de Neon muestra el proyecto `cristal-sagrado-analytics` (`bold-thunder-49369997`) bajo una organización con plan `free`; su período de consumo actual es diciembre de 2026 y registró `compute_time_seconds: 7263` en la consulta de solo lectura. La conexión de Vercel muestra el proyecto `umami` y su dominio productivo. La [tarifa Free de Neon](https://neon.com/pricing) publica 100 CU-h/mes, 1 GB de almacenamiento y 5 GB de salida por proyecto. La cifra de segundos de la API no prueba por sí sola CU-h restantes ni el efecto de 7.920 solicitudes nuevas.

El [límite de 50 llamadas por 15 segundos](https://docs.umami.is/docs/cloud/api-key) aplica a **Umami Cloud**; no se atribuye a esta instalación. Faltan el plan y consumo de Vercel para el proyecto Umami, métricas actuales de Neon expresadas en CU-h/almacenamiento/salida, la configuración efectiva de `UMAMI_API_BASE` y la cuota o restricción propia de la API self-hosted. El plan gratuito observado en Neon no autoriza asumir capacidad ni coste adicional cero. **No se activará el cron hasta medir una consulta seca real y verificar el margen del alojamiento.** Si el margen no alcanza, se propondrá un intervalo mayor y se probará antes de cualquier activación; cambiar a un plan pago requiere autorización aparte.

## Seguridad de Firebase y WIF

El panel usa el proyecto `casa-minndara` según `admin/config.js`; Firebase CLI confirmó acceso de lectura a ese proyecto (`1042194844667`). No existe aún el environment `analytics-production` ni su variable `FIREBASE_PROJECT_ID`; deberá coincidir con ese proyecto antes de escribir. El environment existente `github-pages` conserva `CATALOG_CMS_ENABLED=1` y `CATALOG_ADMIN_WRITES_ENABLED=1`. Se leyó el release productivo `projects/casa-minndara/releases/cloud.firestore`: ruleset `88422c6c-6cb0-4870-91a8-9d0268d13f3b`, actualizado el 7/12/2026 a las 04:45:30 UTC. Su contenido coincide con `origin/main:firestore.rules` salvo un salto de línea final y **no** contiene `analyticsSnapshots`. Por eso el despliegue posterior puede limitarse al bloque nuevo; no hay diferencias preexistentes de otras colecciones que reconciliar.

El diff local agrega **solo** `analyticsSnapshots/{period}`: `get` para cuatro IDs con claim `admin: true`; `list` y todas las escrituras de cliente denegadas. El emulador confirmó lecturas admin, denegación para anónimos y usuarios sin claim, denegación de escrituras incluso para admin, lectura pública de un servicio activo y protección de borradores e historial. Falta verificar una sesión administrativa productiva actual; no se modificaron claims.

La vinculación propuesta para Workload Identity Federation usa un proveedor OIDC de GitHub con condición que exija simultáneamente:

```text
assertion.repository == 'Daegon13/cristal-sagrado-site'
assertion.ref == 'refs/heads/main'
assertion.workflow_ref == 'Daegon13/cristal-sagrado-site/.github/workflows/analytics-sync.yml@refs/heads/main'
assertion.environment == 'analytics-production'
```

Se creará una cuenta de servicio dedicada sin claves descargables y se permitirá su impersonación solamente a ese principal federado. El environment `analytics-production` debe restringirse a `main`; exigir aprobación humana en **cada job** impediría la actualización automática, por lo que el control de activación se mantiene en la variable `ANALYTICS_SYNC_ENABLED` y la autorización previa de este plan. El rol candidato contiene solo `datastore.entities.get`, `datastore.entities.create` y `datastore.entities.update` (y un permiso de base adicional únicamente si la prueba real demuestra necesidad), sin `delete`, `list` ni administración global. [Google Cloud documenta](https://cloud.google.com/firestore/docs/security/iam) que el Admin SDK elude Security Rules y que `set` sin precondición requiere `create` y `update`. WIF restringe **quién** obtiene la identidad, pero con la base predeterminada compartida ese rol puede escribir también documentos del catálogo. [IAM Conditions identifica bases Firestore](https://cloud.google.com/iam/docs/conditions-attribute-reference) como recurso, no colecciones. Por tanto, **no se ha demostrado aislamiento suficiente por colección** en el proyecto actual.

Alternativa para decidir antes de activar: una base Firestore dedicada con IAM acotado a esa base y Rules/clientes adaptados, previa comprobación de facturación; las [bases nombradas no reciben cuota gratuita](https://cloud.google.com/firestore/pricing). Otra opción es un escritor con token Firebase ID sujeto a Rules, que requiere diseñar y probar el intercambio de identidad y cambia el proceso actual. Ninguna se ejecutó. Autorizar explícitamente el riesgo residual de la base compartida sería otra decisión, pero no equivale a `PASS_WIF_IAM` con aislamiento por colección.

## Validación y datos reales

- `npm test`: **75/75** después de la reducción. El mock comprueba exactamente 33 URL, la lectura anterior de eventos y que la comparación de `wa_outbound` conserva valores distintos.
- Emulador Firestore aislado `demo-cristal-analytics-security`: **PASS** para la colección privada y las lecturas indicadas de catálogo, borrador e historial. Se usó `firebase-tools@13.35.1` con JBR 17 y puerto 18081 porque 18080 estaba ocupado.
- `git diff --check`: **PASS**. Node local 22.13.1 queda por debajo del mínimo `>=22.19.0`; se comprobó que 22.19.0 está disponible mediante `npx`. Build e interfaz visual no se repitieron porque no cambiaron desde `cec2172`; el informe anterior registró build de 72 páginas, 52 fichas y Chrome sintético a cinco anchos.
- **Datos reales parciales:** el [run seco #47946724569](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47946724569) del reporte semanal existente terminó correctamente en `main` y no envió correo. Para la semana completa del 30/11 al 06/12 registró **48 visitantes, 166 vistas y 15 salidas a WhatsApp intentadas**. Es una consulta autenticada real a Umami, no una validación del nuevo snapshot: el log no expone sesiones, series ni fecha de actualización, y no se comparó con el panel para ese rango. No hay valores inventados ni ceros sustitutivos. La prueba del nuevo proceso debe ser un `DRY_RUN=true` con la API real, contrastando el mismo rango en el panel de Umami y sin imprimir URL privadas ni eventos individuales.

## Gates

| Gate | Estado al 7/12/2026 |
| --- | --- |
| `PASS_UMAMI_QUOTA` | **PENDIENTE**: Neon Free identificado; margen Neon y plan/uso Vercel sin confirmar. |
| `PASS_ANALYTICS_SECURITY` | **PARCIAL**: Rules productivas leídas y comparadas con `main`, y emulador aprobado; bloque nuevo aún sin desplegar y sesión admin productiva pendiente. |
| `PASS_WIF_IAM` | **NO GO**: identidad aún sin configurar y aislamiento de colección no demostrado en base compartida. |
| `PASS_ANALYTICS_REAL_DATA` | **PARCIAL**: reporte semanal consultó API real en seco; snapshot, series, sesiones y comparación visual pendientes. |
| `READY_FOR_ANALYTICS_PRODUCTION` | **NO GO** hasta resolver los cuatro puntos anteriores y obtener autorización. |
| `PASS_ANALYTICS_DEPLOYMENT`, `PASS_ANALYTICS_PRODUCTION`, `PASS_ANALYTICS_SCHEDULE`, `PASS_CMS_REGRESSION` | Pendientes de despliegue autorizado y comprobación real. |
| `PASS_LUCIA_ACCEPTANCE` | Pendiente de la revisión personal de Lucía. |

## Activación propuesta y rollback

La rama y una PR están publicadas para revisión sin activar producción. Antes de solicitar la decisión final: verificar claims y sesión productivos por lectura, cuotas y consumo del alojamiento, y una consulta seca del nuevo snapshot comparada con el panel de Umami. La solicitud única debe elegir el aislamiento del escritor y cubrir WIF/IAM, Rules, merge a `main` (que despliega Pages), primera escritura, cron, verificación de Lucía y reversión.

Tras autorización: crear WIF/cuenta/rol con el alcance aprobado; comparar y desplegar solo el bloque nuevo de Rules; ejecutar la primera sincronización manual; verificar los cuatro documentos; fusionar y comprobar `https://cristal-sagrado.com/admin/`; verificar autenticación, selector, gráficos y valores; activar `ANALYTICS_SYNC_ENABLED=true` con 180 minutos; observar una ejecución programada; comprobar el CMS y las 52 fichas. El acceso de Lucía requiere sus propias credenciales y su revisión personal; los claims existentes no se alteran.

Para revertir: fijar `ANALYTICS_SYNC_ENABLED=false`, retirar la impersonación WIF o el rol del escritor y revertir Rules/código mediante el proceso aprobado. Los snapshots privados pueden conservarse temporalmente para diagnóstico; eliminarlos requiere una decisión separada. El catálogo y el reporte semanal no dependen de estos documentos.

**PR:** [#17, borrador](https://github.com/Daegon13/cristal-sagrado-site/pull/17); rama publicada en `e2475a2`, con este ajuste documental posterior. **Commit desplegado:** `ffae8019` según `origin/main` y la comprobación previa; no incluye Admin 4.0.

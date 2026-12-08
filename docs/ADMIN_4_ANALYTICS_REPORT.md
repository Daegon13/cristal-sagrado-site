# Admin 4.0 — Centro privado de estadísticas

**Actualizado:** 7 de diciembre de 2026 (America/Montevideo). **Estado:** PR [#17](https://github.com/Daegon13/cristal-sagrado-site/pull/17) en borrador; sin cambios productivos por esta tarea. `main` sigue en `ffae8019` y `gh-pages` en `346cebb8` al último control. Lucía aún no puede ver Admin 4.0 en producción.

## Arquitectura preparada

`Umami self-hosted → GitHub Actions → Firebase Auth técnico → Firestore bajo Security Rules → navegador admin`. El sincronizador conserva métricas, períodos y comparaciones originales. La identidad periódica usa el SDK cliente Firebase, con sesión solo en memoria, contraseña desde GitHub Secrets, UID fijo `analytics-sync-7e87c55a2d4ee217dc3c0e27`, claim `analyticsWriter: true` y ausencia de `admin: true`. El script comprueba ambos antes de acceder a Firestore. La cuenta **todavía no existe** en producción. El workflow dejó de pedir `id-token: write` y ya no usa WIF, Google OAuth ni Admin SDK para escrituras periódicas.

El operador autorizado deberá crear una cuenta de Auth nueva con ese UID, email exclusivo fuera de la lista de acceso del panel y contraseña aleatoria de alta entropía; asignar **solo** el claim `analyticsWriter: true`; y cargar email y contraseña en los Secrets `ANALYTICS_WRITER_EMAIL` y `ANALYTICS_WRITER_PASSWORD` del environment `analytics-production`. La API key web procede de `admin/config.js` y es pública; el código rechaza un proyecto distinto de `casa-minndara`. El environment debe contener `UMAMI_API_BASE`, `PUBLIC_UMAMI_WEBSITE_ID` y `UMAMI_API_KEY`, además de mantener `ANALYTICS_SYNC_ENABLED=false` hasta la activación aprobada. No se copian credenciales personales ni secretos al repositorio.

La cuenta técnica solo puede leer `analyticsSnapshots/_status` y crear/actualizar `today`, `days7`, `days30` y `_status`. No puede listar ni borrar analíticas, leer snapshots, escribir catálogo o ajustes, ni acceder a borradores o historial. Los administradores con claim `admin: true` pueden leer los cuatro documentos concretos, pero no escribirlos desde el navegador. Las Rules comprueban UID y claim, IDs, campos superiores, tipos principales, versión, zona horaria y límites de listas/contadores. El sincronizador valida además comparaciones y filas internas antes de escribir; Firestore Rules no ofrece una iteración general sobre cada elemento de listas dinámicas. [Firebase documenta que el SDK cliente y los Firebase ID Tokens están sujetos a Security Rules](https://firebase.google.com/docs/firestore/use-rest-api).

Para rotar: detener el cron, cambiar la contraseña de la cuenta técnica y el Secret correspondiente, ejecutar una prueba seca y reactivar solo tras comprobar la autenticación. Para revocar: desactivar la cuenta y revocar sus refresh tokens; eso impide nuevas autenticaciones, pero un ID Token ya emitido puede seguir vigente hasta una hora. Si se necesita corte inmediato, desactivar también la autorización de ese UID en Rules y desplegar el cambio autorizado. [Duración y revocación de tokens Firebase](https://firebase.google.com/docs/auth/admin/manage-sessions). El test de emulador comprobó la denegación de un **nuevo** inicio de sesión tras desactivar la cuenta; no simuló el transcurso de una hora.

## Consumo y frecuencias

Se eliminaron cinco consultas de métricas del período anterior por cada uno de tres rangos porque sus respuestas no intervenían en ninguna comparación. Se conserva el conteo anterior de `wa_outbound`; visitantes únicos, sesiones y vistas siguen consultándose en cada intervalo exacto. No se suman visitantes de subperíodos. Son 6 `/stats`, 18 métricas actuales, 3 métricas de eventos anteriores y 6 series: **33 solicitudes Umami** por ciclo normal, salvo reintentos. Una ejecución exitosa hace **5 escrituras Firestore**; el control programado añade **1 lectura de estado**. Cada job productivo realizará además un inicio de sesión técnico. El reporte semanal consulta Umami por separado.

El cron propuesto sigue en `17 */3 * * *` UTC con `ANALYTICS_MIN_INTERVAL_MINUTES=180` por defecto. Puede fijarse en 360 o 720 sin cambiar el cron; los jobs intermedios se saltan tras leer estado. GitHub puede retrasar jobs, por lo que estos son máximos teóricos para 30 días, sin incluir intentos fallidos ni lecturas del panel:

| Intervalo | Ciclos exitosos | Solicitudes Umami | Escrituras Firestore | Lecturas de estado |
| --- | ---: | ---: | ---: | ---: |
| 3 horas | 240 | 7.920 | 1.200 | 240 |
| 6 horas | 120 | 3.960 | 600 | hasta 240 |
| 12 horas | 60 | 1.980 | 300 | hasta 240 |

Con 6 o 12 horas el workflow sigue despertando cada tres horas y lee estado en cada job; el coste de esa lectura no desaparece. Si se desea bajar también las ejecuciones de Actions, habrá que cambiar el cron con una revisión posterior. Una prueba seca hace 33 solicitudes, ninguna lectura/escritura Firestore ni inicio de sesión técnico. El medidor preparado registra llamadas HTTP reales (incluidos reintentos), duración, bytes de respuesta y errores sin registrar cuerpos, URLs con parámetros ni tokens. La cuota gratuita publicada de la base predeterminada de [Firestore](https://cloud.google.com/firestore/pricing) es compartida con el CMS; estas cifras no son una garantía de coste total cero.

## Alojamiento de Umami

La web pública y las variables efectivas de `github-pages` apuntan a `https://umami-navy-iota.vercel.app/api` y al Website ID `1947cb75-1c90-4694-9dce-56d8ca7c094d`; `UMAMI_API_KEY` existe como Secret de ese environment. Umami es **self-hosted** en el proyecto Vercel `umami` y usa el proyecto Neon `cristal-sagrado-analytics`. El plan de Neon consultado es Free; para diciembre de 2026 su API informó `compute_time_seconds=7263`, `active_time_seconds=27344` y `data_transfer_bytes=1343882`, con autoscaling 0,25–2 CU. El endpoint detallado respondió 403 en Free. Esos segundos no indican CU-h restantes. [Neon Free publica 100 CU-h/mes, 1 GB de almacenamiento y 5 GB de salida por proyecto](https://neon.com/pricing).

El conector de Vercel confirmó proyecto y deployment, pero su consulta de facturación respondió `404 costs_not_found`; **plan y margen restantes desconocidos**. Diego debe revisar [Vercel Usage del team](https://vercel.com/daegon13s-projects/~/usage), filtrando por proyecto `umami` y ciclo actual; [Vercel Billing](https://vercel.com/daegon13s-projects/~/settings/billing) para el plan; y [Neon, proyecto de analíticas](https://console.neon.tech/app/projects/bold-thunder-49369997) para compute, almacenamiento y transferencia. [Vercel indica dónde ver plan y uso](https://vercel.com/docs/pricing/manage-and-optimize-usage). **Si el team usa Hobby, [Vercel lo limita a uso personal no comercial](https://vercel.com/docs/limits/fair-use-guidelines); la actividad comercial del sitio exige resolver esa compatibilidad antes de activar, sin contratar nada automáticamente.** El límite de API de Umami Cloud no se aplica a esta instalación propia.

No se elige aún entre 3, 6 y 12 horas: incluso 12 horas requiere confirmar la compatibilidad del plan de Vercel y el margen efectivo de Neon. Si el margen es insuficiente, ajustar la frecuencia o alojamiento mediante una nueva decisión sin gasto no autorizado.

## Evidencia de seguridad y datos

- Firebase CLI confirmó el proyecto `casa-minndara` (número `1042194844667`). El ruleset desplegado `88422c6c-6cb0-4870-91a8-9d0268d13f3b`, actualizado el 7/12/2026 a las 04:45:30 UTC, coincide con `origin/main:firestore.rules` salvo salto de línea final y **no** incluye `analyticsSnapshots`. El diff de la PR agrega solo helpers de validación y permisos de esa colección; las reglas de catálogo, borradores, historial, rutas y ajustes no se modifican.
- Los emuladores aislados de Auth y Firestore pasaron con una cuenta demo creada con UID y claim técnico. Se comprobaron las cuatro escrituras permitidas, lectura de estado, rechazo de documentos fuera de ruta y datos malformados, denegación de listas/borrados y de acceso a otras colecciones. Un admin legítimo leyó estadísticas sin poder escribirlas; anónimos, usuario común, UID incorrecto y cuenta técnica sin claim fueron rechazados. Al desactivar la cuenta demo, un nuevo login falló. El CMS conservó la lectura pública de un servicio activo y el acceso admin a borradores e historial.
- `npm test`: **76/76** con Node 22.19.0. El mock comprueba 33 solicitudes y la comparación anterior de WhatsApp. `git diff --check`: **PASS**. Build/UI no se repitieron: no cambió la interfaz; la evidencia previa registra 72 páginas, 52 fichas y Chrome sintético a cinco anchos.
- El [run seco #47946724569](https://github.com/Daegon13/cristal-sagrado-site/actions/runs/47946724569) del reporte semanal existente consultó la API real y no envió correo: 30/11–06/12, **48 visitantes, 166 vistas y 15 intentos de salida a WhatsApp**. No es una ejecución del nuevo snapshot ni prueba de sesiones, series, tamaño, duración o correspondencia con el panel. No se sustituyeron datos ausentes por ceros. Los clics son intentos, no mensajes recibidos ni ventas.

## Gates

| Gate | Estado |
| --- | --- |
| `PASS_ANALYTICS_WRITER_ISOLATION` | **PASS_LOCAL** en emuladores; cuenta, Rules y secretos productivos pendientes. |
| `PASS_ANALYTICS_SECURITY` | **PARCIAL**: reglas locales probadas y deployed rules comparadas; nuevo bloque sin desplegar, acceso admin productivo pendiente. |
| `PASS_UMAMI_QUOTA` | **PENDIENTE**: Neon Free identificado; CU-h restantes y plan/uso Vercel sin verificar. |
| `PASS_ANALYTICS_REAL_DATA` | **PARCIAL**: reporte semanal real en seco; snapshot y contraste con panel pendientes. |
| `READY_FOR_ANALYTICS_PRODUCTION` | **NO GO** hasta cerrar los gates anteriores y recibir autorización. |
| `PASS_ANALYTICS_DEPLOYMENT`, `PASS_ANALYTICS_PRODUCTION`, `PASS_ANALYTICS_SCHEDULE`, `PASS_CMS_REGRESSION` | Pendientes de despliegue y comprobación autorizados. |
| `PASS_LUCIA_ACCEPTANCE` | Pendiente de la revisión personal de Lucía. |

## Activación controlada y reversión

Antes de pedir autorización final: Diego aporta lectura del plan/uso Vercel y Neon y una comparación del mismo rango en el panel Umami; se verifica una sesión admin productiva sin alterar claims. El nuevo sincronizador requiere acceso a la API mediante un Secret del environment aún inexistente: su primera ejecución seca se hará después de configurar ese Secret con autorización, **antes de crear snapshots o activar el cron**, para medir 33 solicitudes esperadas, tiempo, bytes, errores, períodos, series y zona horaria. La PR permanece en borrador y `ANALYTICS_SYNC_ENABLED` desactivado.

La **única solicitud final** debe cubrir: crear la identidad técnica con el UID indicado y claim exclusivo; cargar secretos del environment; desplegar únicamente las Rules revisadas; ejecutar y revisar la primera sincronización real; fusionar PR #17 (lo que despliega Admin 4.0 por Pages); comprobar `https://cristal-sagrado.com/admin/`, lectura admin, selector, gráficos y valores; elegir/activar 3, 6 o 12 horas; observar un ciclo programado; comprobar CMS y 52 fichas; y aplicar rollback si falla. Lucía debe probar personalmente su acceso antes de aprobar su aceptación.

Para revertir: desactivar `ANALYTICS_SYNC_ENABLED`; desactivar la cuenta técnica y revocar refresh tokens; si urge, retirar el permiso del UID en Rules; restaurar código y Rules previos mediante el procedimiento aprobado. Los cuatro documentos privados pueden conservarse para diagnóstico y eliminarse solo con decisión separada. No se modifica catálogo ni reporte semanal.

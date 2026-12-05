# Catálogo responsive: evidencia local

Referencia visual anterior: `282cdce`. Integración en `main` desde `235856a`, sin incluir SEO 3.1.

| Vista | Antes | Después |
| --- | --- | --- |
| Móvil, magia roja, 390 px | [PNG](before/movil-roja.png) | [PNG](after/movil-roja.png) |
| Tablet, magia blanca, 768 px | [PNG](before/tablet-blanca.png) | [PNG](after/tablet-blanca.png) |
| Escritorio, magia negra, 1280 px | [PNG](before/escritorio-negra.png) | [PNG](after/escritorio-negra.png) |

Las capturas se hicieron con Chrome automatizado mediante el protocolo de depuración. Las anteriores usan el checkout base aislado; las posteriores muestran las fichas reemplazadas por Firestore. Los archivos están fuera de `public/` y no entran en `dist/`.

La prueba `scripts/qa-catalog-responsive.mjs` verificó las cuatro categorías en 320, 360, 375, 390, 414, 480, 768, 960, 1024, 1280, 1440 y 1920 px: 48 combinaciones, sin desbordes, con el CTA de ancho completo y un objetivo táctil de al menos 44 px. También verificó búsqueda, foco por Tab, enlace del nombre, precio, ausencia del texto largo y del enlace «Ver descripción completa», y un evento por acción. Una segunda pasada verificó el DOM dinámico de Firestore en 390, 960 y 1280 px para las cuatro categorías.

En `main`, `npm test` pasó 58/58; `npm run build` generó 71 páginas; `npm run test:build` verificó los 52 detalles, sin la sección de descripción completa y con `benefits` y `notFor` conservados. `scripts/qa-approved-copy.mjs` confirmó las 52 fichas dinámicas en cuatro anchos, con solicitudes de lectura a Firestore y sin excepciones JavaScript.

La revisión física en Safari, WebView y el teléfono de Lucía queda pendiente. La URL local depende de que el equipo siga encendido y conectado a la misma red Wi-Fi.

# Matriz de campos del CMS

La fuente tras el corte será `services/{id}` en Firestore. El build CMS genera `services.public.json` v2; `getPublicServices()` no aplica el overlay aprobado a v2. Las pruebas locales usan un proyecto `demo-`.

| Control / campo | Firestore | Snapshot v2 | Superficie pública | Prueba |
| --- | --- | --- | --- | --- |
| Nombre | `name` | `name` | Tarjeta, ficha, CTA directo | `qa-cms-publication` |
| Precio | `price`, `currency` | Ambos | Tarjeta y ficha | `qa-cms-publication` |
| Descripción breve | `descriptionShort` | Igual | Tarjeta, encabezado de ficha, SEO si no hay texto específico | `qa-cms-publication`, `qa-built-seo` |
| Descripción completa | `descriptionLong` | Igual | Sección «Acerca de este trabajo» | `qa-cms-publication`, `qa-built-seo` |
| Intenciones | `intent` | Igual | Chips de tarjeta y ficha | `qa-cms-publication` |
| Características | `benefits` | Igual | Ficha | `qa-cms-publication` |
| Ideal para | `idealFor` | Igual | Tarjeta y ficha | `qa-cms-publication` |
| Alcance y límites | `notFor` | Igual | Ficha | `qa-cms-publication` |
| Imágenes | `images` HTTPS | Igual | Principal en tarjeta CMS y ficha; adicionales en galería de ficha | `qa-cms-publication` |
| Duración | `duration` | Igual | Ficha CMS, con indicación de confirmar condiciones | `qa-cms-publication` |
| Destacado | `featured` | Igual | Insignia de tarjeta | `qa-cms-publication` |
| Orden | `order` | Igual | Orden de tarjetas; se cambia en transacción independiente | `catalog-reorder.emulator` |
| Mensaje directo | `ctaText` | Igual | CTA directo de tarjeta y ficha | `qa-cms-publication`, `whatsapp.test` |
| SEO | `seo.title`, `seo.description` | Igual | Título y metadescripción de ficha | `qa-cms-publication`, `qa-built-seo` |
| URL | `category`, `slug` | Ambos | Ruta, enlaces, canonical, sitemap | `qa-built-seo`, `qa-cms-publication` |
| Estado | `status`, `active` | Publicados activos solamente | Alta/baja de tarjetas, fichas y sitemap en siguiente build | `qa-cms-publication`, reglas |
| Etiquetas internas | `tags` | Igual | Sin render público; no se editan en formulario habitual | Revisión de componentes |
| Configuración general | `settings/site` | No incluida | Sin efecto en HTML; controles deshabilitados | Revisión de código |
| Texto legacy | Respaldo e historial privados | Excluido | Ninguna | `catalog-migration.test`, plan de reconciliación |

`intent` describe temas visibles al visitante. `tags` queda reservado como metadato interno y no duplica esos temas en el editor.

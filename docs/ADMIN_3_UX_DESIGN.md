# Admin 3.0 — editor visual

La vista de edición ocupa la página y tiene URL `?cat=…&edit=ID`. En escritorio organiza campos y vista previa en dos columnas. En móvil permite alternar **Editar** y **Vista previa**; la barra inferior mantiene **Volver**, **Guardar borrador** y, cuando existe borrador, **Publicar cambios** visibles. El documento es la zona principal de desplazamiento.

Los campos habituales son nombre, precio, duración, texto de catálogo, etiquetas, ideal para e imagen por URL. Descripción de ficha, condiciones, SEO y mensaje se muestran en secciones desplegables o más abajo. No se cambian IDs ni URL de trabajos publicados desde el formulario. Las imágenes se ordenan por líneas; la primera es la portada. Firebase Storage no tiene reglas/coste/carga aprobados para este flujo, así que la carga desde el dispositivo no se simula y el panel explica la alternativa HTTPS.

La vista previa carga el **HTML y CSS públicos reales** dentro de un iframe de mismo origen sin permiso para ejecutar scripts. El editor modifica únicamente su DOM en memoria; los enlaces quedan sin interacción. El marco no ejecuta analytics ni envía consultas. Hay vista de tarjeta y ficha completa, opción móvil/escritorio y comparación con la versión visible. Ningún borrador se envía a una ruta pública de preview. La altura del marco se ajusta al contenido para mantener una sola barra principal.

Las notificaciones integradas sustituyen `alert()`. Las operaciones destructivas piden confirmación. Los botones de escritura quedan deshabilitados con explicación cuando el CMS aún no está habilitado. La búsqueda sigue filtrando en memoria. Los selectores tienen contraste y altura de al menos 44 px; el encabezado móvil trunca el correo sin tapar los controles.

## Comparativas visuales

| Antes | Después |
| --- | --- |
| [Editor anterior, móvil](visual-qa/admin2-after-mobile-editor.jpg) | [Editor 3.0, móvil](visual-qa/admin3-after-editor-390.jpg) |
| [Listado anterior, móvil](visual-qa/admin2-after-mobile-list.jpg) | [Listado 3.0, móvil](visual-qa/admin3-after-list-390.jpg) |
| [Editor anterior, escritorio](visual-qa/admin2-after-desktop.jpg) | [Editor 3.0, escritorio](visual-qa/admin3-after-editor-1440.jpg) |
| Vista previa aproximada | [Vista previa con HTML público, móvil](visual-qa/admin3-after-preview-390.jpg) |

[Comparación lado a lado](visual-qa/admin3-comparison.html). Las capturas nuevas proceden de Chrome automatizado con datos públicos aprobados en el emulador LAN. No acreditan un teléfono físico, Safari ni aceptación de Lucía.

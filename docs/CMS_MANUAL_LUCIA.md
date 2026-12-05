# Cómo administrar trabajos (entorno de desarrollo)

1. Abrí la URL local del panel con `?emulator=1` desde la misma red Wi-Fi. Usá la cuenta de prueba que está en `.local/catalog-migration/dev-admin.json`; es solo para el emulador.
2. Elegí una categoría. Usá **Buscar** o **Estado** para encontrar un trabajo.
3. Pulsá **Editar**. Revisá nombre, textos, precio, etiquetas, imágenes y la vista previa móvil/escritorio. El slug de un trabajo publicado queda fijo para conservar su enlace.
4. Pulsá **Guardar borrador**. La web todavía muestra la versión anterior. En la lista aparecerá “Borrador pendiente”.
5. Revisá y pulsá **Publicar** en la lista. Tras el próximo build automático, el cambio aparecerá en tarjetas, ficha y sitemap. La publicación real no es instantánea.
6. **Despublicar** retira temporalmente el trabajo en el siguiente build; **Archivar** lo conserva sin mostrarlo. No se elimina físicamente. **Historial** permite elegir una versión anterior; se recupera como borrador y requiere una nueva publicación.
7. **Duplicar** crea un borrador con otro ID y slug. Revisá todo antes de publicar. **Descartar borrador** borra solo los cambios no publicados, después de confirmar.

Si aparece “el publicado cambió”, recargá la lista y revisá el trabajo antes de volver a guardar. Si no se refleja una publicación, comprobá primero el workflow de Pages; un fallo deja visible el último sitio válido.

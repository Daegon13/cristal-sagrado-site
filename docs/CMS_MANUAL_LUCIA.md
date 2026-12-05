# Manual breve para Lucía — panel de prueba

El panel nuevo está disponible **solo en desarrollo**. La URL local de esta prueba es `http://127.0.0.1:4322/admin/?emulator=2` mientras el emulador y el servidor estén abiertos. La cuenta de prueba se guarda de forma privada en `.local/catalog-migration/dev-admin.json`.

1. Entrá a **Inicio** para ver cantidades reales, cambios recientes y el estado de este build local. «En este build local» no significa que ya esté publicado en el sitio real.
2. Entrá a **Trabajos** o elegí una categoría. Buscá por nombre sin preocuparte por tildes o mayúsculas. Podés filtrar por estado. **Más acciones** reúne historial, duplicar, despublicar y archivar.
3. Pulsá **Editar**. En **General** cambiás nombre, precio, duración y destacado. En **Contenido** editás el resumen, la descripción completa, intenciones, destinatarios y límites. En **Imágenes** agregás una URL HTTPS por línea; la primera es la portada. En **Avanzado** están la URL permanente, SEO y mensaje directo de WhatsApp.
4. Revisá la vista previa de tarjeta o ficha en móvil/escritorio y el mensaje que abrirá WhatsApp. Es una representación local aproximada; antes de aprobar el corte revisaremos la ficha real en el build.
5. Pulsá **Guardar borrador**. La web sigue igual. Después elegí **Publicar**; el panel indicará que el cambio espera un build. Solo el manifiesto del sitio real puede confirmar que ya aparece en la web.
6. Para cambiar el orden, arrastrá un trabajo sobre otro o usá los botones **Subir** y **Bajar** de «Más acciones». El orden se guarda como una operación separada y conserva los borradores de contenido.
7. **Despublicar** retira el trabajo del siguiente build; **Archivar** lo conserva sin mostrarlo. **Historial** permite recuperar una versión anterior como borrador y publicarla después. **Duplicar** crea un borrador nuevo para revisar.

Si cerrás el editor con cambios sin guardar, aparece una advertencia. Si otro editor publicó mientras trabajabas, recargá y revisá el borrador antes de continuar. La **Configuración** general muestra «no disponible» porque aún no cambia el HTML público; no intentes usar esos controles.

La migración y las escrituras de producción están bloqueadas hasta una autorización posterior. No compartas la cuenta de prueba ni publiques sus datos.

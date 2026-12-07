# Cristal Sagrado Admin 3.1 — Professional UI/UX Polish

Actúa como diseñador senior de productos digitales, especialista en UX/UI, accesibilidad, diseño responsive, sistemas de diseño y desarrollo frontend.

Repositorio: `Daegon13/cristal-sagrado-site`.

## 1. Contexto

El administrador de Cristal Sagrado ya se encuentra operativo en producción.

La migración de Firestore ha permitido sincronizar el catálogo administrativo con la web pública. Actualmente es posible gestionar trabajos, editar contenido, guardar borradores, publicar modificaciones y visualizar los datos correspondientes.

La arquitectura principal del CMS ya está desarrollada y no debe reconstruirse.

Sin embargo, aunque el administrador es funcional, todavía conserva una apariencia demasiado técnica y poco refinada.

Queremos realizar una última intervención exclusivamente orientada a conseguir una experiencia administrativa moderna, profesional, agradable y fácil de utilizar para Lucía.

El objetivo es entregar un producto terminado, no simplemente una interfaz funcional.

## 2. Objetivos principales

- Elevar significativamente la calidad visual del administrador.
- Mejorar la comodidad de uso cotidiano.
- Reducir la carga cognitiva.
- Facilitar la identificación de las acciones principales.
- Mejorar la legibilidad y jerarquía visual.
- Consolidar una identidad gráfica coherente.
- Refinar la experiencia desde dispositivos móviles.
- Mantener intactas las funcionalidades actuales.
- Evitar regresiones en producción.

La referencia conceptual debe ser un CMS comercial moderno, comparable en facilidad de uso a gestores de contenido y tiendas online profesionales.

No copiar literalmente ningún producto existente.

## 3. Restricciones fundamentales

Esta intervención es una fase de refinamiento frontend.

No modificar innecesariamente:

- Arquitectura de Firestore.
- Esquema de documentos.
- Autenticación.
- Custom claims.
- Reglas de seguridad.
- Migraciones.
- Identificadores de servicios.
- Sistema de publicación.
- Variables de producción.
- Historial de versiones.
- Lógica de borradores.
- Integración con Astro.
- GitHub Actions.
- SEO público.
- Analítica de Umami.
- Flujos de WhatsApp.
- Contenido comercial existente.

No introducir dependencias pesadas ni migrar el administrador a otro framework únicamente por motivos visuales.

Preservar la simplicidad técnica y el rendimiento.

## 4. Auditoría inicial y línea base

Antes de modificar el código:

1. Inspeccionar la rama actual y el último commit desplegado.
2. Verificar el funcionamiento del administrador.
3. Confirmar el estado del manifiesto público.
4. Confirmar que el CMS v2 está operativo.
5. Revisar los componentes, estilos y estructuras HTML existentes.
6. Identificar inconsistencias visuales, problemas responsive y duplicaciones de estilos.
7. Registrar capturas del estado actual.
8. Establecer una línea base de pruebas funcionales y visuales.

Evaluar:

- Jerarquía visual.
- Tipografía.
- Colores.
- Espaciado.
- Botones.
- Formularios.
- Navegación.
- Accesibilidad.
- Estados de publicación.
- Vista previa.
- Experiencia móvil.
- Feedback de operaciones.

No utilizar esta auditoría como motivo para iniciar otro rediseño arquitectónico.

## 5. Sistema de diseño

Crear o consolidar un sistema de diseño administrativo reutilizable mediante variables CSS y componentes consistentes.

### 5.1. Identidad cromática

Utilizar como referencia:

- Fondo principal: negro cálido con matices violáceos, `#151117`.
- Superficies: `#211A25`.
- Superficies elevadas: `#2B222C`.
- Bordes: `#45333F`.
- Bordó principal: `#78324B`.
- Bordó interactivo: `#923D59`.
- Dorado suave: `#E7C78E`.
- Texto principal: `#F5E9DC`.
- Texto secundario: `#BFAEBC`.
- Estado positivo: `#86C7A2`.

Estos colores son una dirección visual orientativa. Ajustarlos cuando sea necesario para garantizar contraste y coherencia con la marca.

Evitar saturación excesiva, fondos demasiado planos y bordes innecesariamente brillantes.

El resultado debe ser elegante, moderno y profesional, manteniendo la identidad de Cristal Sagrado.

### 5.2. Tipografía

Establecer una escala tipográfica consistente.

Referencias orientativas:

- Títulos principales: 26–32 px.
- Títulos de sección: 18–22 px.
- Nombre de los trabajos: 16–18 px.
- Texto habitual: 14–16 px.
- Etiquetas y metadatos: 12–14 px.
- Campos de formulario en móvil: mínimo 16 px.

No utilizar textos excesivamente pequeños para acomodar elementos.

Priorizar la legibilidad sobre la densidad de información.

### 5.3. Espaciado

Adoptar una escala coherente de espaciado:

4, 8, 12, 16, 24 y 32 px.

Evitar:

- Elementos visualmente pegados.
- Formularios comprimidos.
- Márgenes inconsistentes.
- Bordes excesivos.
- Tarjetas con demasiada información simultánea.

Utilizar radios de borde consistentes y sombras discretas únicamente cuando aporten jerarquía.

## 6. Modernización de los botones

Establecer una jerarquía clara de acciones.

### Acciones primarias

Utilizar botones sólidos, claramente identificables.

Ejemplos:

- Nuevo trabajo.
- Editar trabajo.
- Publicar cambios.

La publicación debe ser la acción principal dentro del editor cuando se encuentre disponible.

### Acciones secundarias

- Guardar borrador.
- Ver en mi web.
- Comparar versiones.

Utilizar variantes visuales diferenciadas que no compitan innecesariamente con la acción principal.

### Acciones neutrales

- Volver.
- Cancelar.
- Cerrar.
- Más opciones.

### Acciones sensibles

- Archivar.
- Despublicar.
- Descartar borrador.

Utilizar estilos de advertencia o peligro exclusivamente cuando correspondan.

### Requisitos generales

- Altura táctil mínima de 44 px.
- Padding horizontal consistente.
- Iconos acompañados por texto cuando sea necesario.
- Estados hover, focus, active, disabled y loading.
- Contraste suficiente.
- Feedback visual inmediato.
- Prevención de dobles envíos.
- Ausencia de saltos de tamaño durante operaciones.

Incorporar iconografía SVG consistente y ligera, preferentemente reutilizando recursos existentes o una solución sin dependencias innecesarias.

Los iconos deben ayudar a identificar acciones, no actuar como decoración excesiva.

## 7. Dashboard y navegación

### 7.1. Encabezado

Refinar el encabezado para que incluya:

- Identidad de Cristal Sagrado.
- Nombre del espacio administrativo.
- Identificación del usuario autenticado.
- Acceso claro al cierre de sesión.

No mostrar permanentemente información técnica o correos electrónicos extensos si perjudican la distribución visual.

### 7.2. Navegación lateral

En escritorio, mejorar la barra lateral mediante:

- Iconos reconocibles.
- Agrupación lógica de secciones.
- Estado activo claramente visible.
- Espaciado uniforme.
- Hover discreto.
- Separadores sutiles.

Secciones:

- Inicio.
- Mis trabajos.
- Magia roja.
- Magia blanca.
- Magia negra.
- Magia verde.

Añadir accesos a borradores y archivados si las funciones actuales permiten implementarlos sin modificar la arquitectura.

Evitar duplicar visualmente los estados activos de navegación.

### 7.3. Navegación móvil

La navegación actual funciona, pero resulta demasiado comprimida en pantallas estrechas.

Evaluar una navegación móvil más cómoda mediante menú desplegable, selector de categoría o panel lateral accesible.

Priorizar:

- Acceso sencillo a todas las categorías.
- Indicaciones claras de ubicación.
- Controles táctiles cómodos.
- Ausencia de desbordamiento horizontal de la página.
- Uso eficiente del espacio vertical.

## 8. Rediseño del listado de trabajos

El listado actual es funcional, pero los nombres, precios, estados y acciones tienen una jerarquía visual insuficiente.

Diseñar tarjetas administrativas compactas, elegantes y fácilmente escaneables.

Cada trabajo debe mostrar:

- Nombre destacado.
- Icono o imagen de categoría, cuando corresponda.
- Descripción breve real.
- Precio claramente visible.
- Estado de publicación.
- Indicador de borrador, cuando exista.
- Botón Editar trabajo.
- Botón Ver en mi web.
- Menú de acciones secundarias.

### Distribución recomendada

Primera zona:

Nombre, estado y precio.

Segunda zona:

Descripción breve limitada visualmente a dos líneas.

Tercera zona:

Acciones administrativas.

En escritorio, evaluar una distribución horizontal compacta que permita visualizar múltiples trabajos sin perder legibilidad.

En móvil, utilizar una distribución vertical con las acciones al pie de cada tarjeta.

Evitar que los precios aparezcan como metadatos diminutos.

No repetir innecesariamente la categoría dentro de cada tarjeta cuando el usuario ya está navegando esa categoría.

### Menú de acciones secundarias

Reemplazar el botón extenso «Más acciones» por un control compacto con tres puntos y nombre accesible.

Agrupar:

- Duplicar.
- Historial.
- Restaurar, cuando corresponda.
- Despublicar.
- Archivar.

El menú debe:

- Permanecer dentro del viewport.
- Poder utilizarse mediante teclado.
- Cerrarse al seleccionar una acción o pulsar fuera.
- Evitar desplazamientos inesperados del listado.
- Ser cómodo en pantallas táctiles.

## 9. Buscador y filtros

Mejorar visualmente el buscador existente sin alterar su optimización de consultas.

Implementar:

- Icono de búsqueda.
- Placeholder comprensible.
- Botón para limpiar la búsqueda.
- Selector de estado visualmente consistente.
- Contador de resultados.
- Estado vacío amigable.

Textos sugeridos:

«Buscar un trabajo...»

«No encontramos trabajos con esa búsqueda.»

«Mostrando 18 de 18 trabajos.»

No aumentar las lecturas de Firestore por cada pulsación.

## 10. Refinamiento del editor de trabajos

Conservar la arquitectura de edición y vista previa que ya funciona.

La intervención debe mejorar la experiencia, no sustituir el flujo existente.

### 10.1. Encabezado del editor

Mostrar:

- Nombre del trabajo que se está editando.
- Categoría.
- Estado actual.
- Botón Volver claramente visible.
- Indicador de cambios pendientes.

Evitar encabezados genéricos que no permitan identificar rápidamente el trabajo abierto.

### 10.2. Distribución en escritorio

Mantener el modelo de dos columnas:

Izquierda: edición.

Derecha: vista previa.

Mejorar:

- Ancho relativo de ambas columnas.
- Espaciado entre secciones.
- Alineación.
- Posición de la vista previa durante el desplazamiento.
- Aprovechamiento del espacio disponible.

La vista previa puede permanecer visible mediante sticky positioning cuando exista espacio suficiente.

No crear múltiples zonas de scroll innecesarias.

### 10.3. Información principal

Colocar al principio del editor los campos que Lucía utiliza con mayor frecuencia:

- Nombre.
- Precio.
- Duración.
- Descripción breve.
- Etiquetas visibles.
- Ideal para.

El precio no debe quedar relegado al final de un formulario extenso.

Agrupar los campos siguiendo su relación semántica y frecuencia de uso.

### 10.4. Opciones secundarias

Agrupar en secciones desplegables o claramente diferenciadas:

- Descripción de la ficha completa.
- Información adicional.
- Alcance y condiciones.
- Imágenes.
- SEO.
- Dirección permanente.
- Mensaje de WhatsApp.

Las condiciones relevantes para los clientes deben conservarse en las superficies públicas correspondientes.

No ocultar información material ni modificar textos comerciales durante esta intervención.

### 10.5. Formularios

Unificar el diseño de:

- Inputs.
- Textareas.
- Selectores.
- Checkboxes.
- Interruptores.
- Labels.
- Textos de ayuda.
- Mensajes de validación.

Utilizar:

- Alturas consistentes.
- Bordes discretos.
- Indicadores de foco visibles.
- Márgenes adecuados.
- Campos suficientemente anchos.
- Textos comprensibles.
- Contadores de caracteres únicamente cuando aporten utilidad.

Evitar fieldsets excesivamente densos o visualmente pesados.

Garantizar que los controles agrupados se encuentren correctamente alineados.

## 11. Barra persistente de acciones

Refinar la barra inferior de acciones existente.

Debe mostrar según el estado del trabajo:

- Volver.
- Guardar borrador.
- Publicar cambios.
- Descartar borrador, cuando corresponda.

Debe permanecer visible durante la edición sin cubrir contenido.

Incorporar los márgenes necesarios para dispositivos con áreas seguras inferiores.

Mostrar un indicador de estado:

- Sin cambios pendientes.
- Tenés cambios sin guardar.
- Guardando...
- Borrador guardado.
- Cambios publicados.

No mostrar como operativa ninguna acción que no pueda ejecutarse en el estado actual.

Mantener la distinción entre guardar un borrador y publicar.

No provocar publicaciones accidentales.

## 12. Vista previa premium

La vista previa es una de las funcionalidades más importantes del administrador.

Refinar su contenedor y controles, conservando la fidelidad con los componentes públicos.

Incorporar selectores visuales modernos con iconos para:

- Tarjeta móvil.
- Tarjeta escritorio.
- Ficha completa móvil.
- Ficha completa escritorio.

Refinar el control:

«Comparar con la versión visible ahora».

Diferenciar claramente:

- Versión publicada.
- Cambios en edición.

La vista previa debe mantener los estilos y datos efectivos de la web.

No crear una maqueta independiente que vuelva a divergir del catálogo público.

No generar eventos de Umami ni abrir consultas reales de WhatsApp desde acciones simuladas.

## 13. Estados y feedback de publicación

Implementar un lenguaje visual consistente para los estados.

- Visible en tu web: verde suave.
- Borrador: ámbar.
- Actualización pendiente: violeta o azul suave.
- Despublicado: gris.
- Archivado: gris neutro.
- Error: rojo moderado.

Los estados deben incluir texto comprensible y no depender exclusivamente del color.

No confundir una escritura exitosa en Firestore con una actualización efectiva de la web.

Conservar la lógica real de revisión del catálogo.

Textos sugeridos:

«Este trabajo ya está visible en tu página.»

«Guardaste un borrador. Tus clientes todavía ven la versión anterior.»

«Tus cambios están guardados y la web está pendiente de actualizarse.»

«Los cambios ya están visibles para tus clientes.»

«No pudimos actualizar la página. Tus cambios siguen guardados.»

## 14. Notificaciones y confirmaciones

Sustituir, cuando todavía existan, los alertas nativos genéricos por notificaciones y diálogos integrados.

Implementar toasts para:

- Borrador guardado.
- Cambios publicados.
- Trabajo creado.
- Trabajo duplicado.
- Orden actualizado.
- Versión restaurada.
- Errores de conexión.
- Errores de validación.

Las notificaciones deben:

- Ser discretas.
- Tener suficiente duración.
- Ser accesibles mediante lectores de pantalla.
- No bloquear controles.
- Diferenciar éxito, información y error.
- No informar éxito antes de recibir confirmación real.

Las operaciones sensibles deben utilizar diálogos de confirmación claros.

Explicar las consecuencias de archivar, despublicar o descartar borradores.

## 15. Microinteracciones y acabado premium

Incorporar detalles visuales discretos:

- Transiciones suaves de 120–200 ms.
- Hover refinado.
- Cambios de foco claros.
- Feedback al pulsar botones.
- Indicadores de carga.
- Skeletons cuando exista una espera significativa.
- Aparición discreta de notificaciones.
- Transiciones de apertura y cierre.

Respetar `prefers-reduced-motion`.

No utilizar animaciones pesadas, efectos excesivos, fondos animados o elementos que reduzcan el rendimiento.

El administrador debe transmitir profesionalismo, no parecer una demostración de efectos visuales.

## 16. Experiencia móvil prioritaria

Lucía debe poder administrar su catálogo cómodamente desde su teléfono.

En móvil:

- Mantener un único desplazamiento principal.
- Mostrar campos con tamaño táctil adecuado.
- Evitar textos demasiado pequeños.
- Evitar botones estrechos.
- Adaptar la navegación.
- Mantener acciones principales accesibles.
- Permitir alternar cómodamente entre edición y vista previa.
- Evitar que el teclado virtual cubra acciones necesarias.
- Mantener el contenido visible al enfocar campos.
- Evitar scroll horizontal global.
- Garantizar menús secundarios accesibles.

Probar tanto orientación vertical como horizontal cuando corresponda.

No considerar suficiente que el contenido simplemente entre dentro del ancho del dispositivo.

Debe ser cómodo de utilizar.

## 17. Accesibilidad

Aplicar criterios WCAG 2.2 AA como objetivo de calidad.

Comprobar:

- Contraste de textos.
- Contraste de controles.
- Navegación mediante teclado.
- Orden lógico de foco.
- Nombres accesibles de botones.
- Labels vinculados a campos.
- Mensajes de error asociados a controles.
- Estados anunciados correctamente.
- Gestión de foco en diálogos.
- Áreas táctiles.
- Compatibilidad con zoom.
- Preferencias de movimiento reducido.

Utilizar HTML semántico siempre que sea posible.

Realizar comprobaciones automatizadas y revisión manual.

## 18. Mantenibilidad y rendimiento

Consolidar estilos redundantes.

Reutilizar componentes y variantes.

Evitar:

- CSS duplicado.
- Estilos inline innecesarios.
- Selectores excesivamente específicos.
- Uso indiscriminado de `!important`.
- Dependencias adicionales pesadas.
- Nuevas consultas innecesarias a Firestore.
- Duplicación del renderizado público.

Mantener el mecanismo existente de sincronización entre el código fuente administrativo y los archivos servidos por Astro.

Comprobar el impacto sobre tamaño de assets y tiempo de carga.

## 19. Pruebas funcionales de regresión

Verificar en un entorno aislado:

- Inicio y cierre de sesión.
- Navegación entre categorías.
- Búsqueda.
- Filtros.
- Apertura del editor.
- Edición de campos.
- Vista previa.
- Comparación de versiones.
- Guardado de borradores.
- Publicación.
- Creación de trabajos.
- Duplicación.
- Historial.
- Restauración.
- Archivado.
- Despublicación.
- Reordenamiento.
- Enlaces hacia la web.
- Estado de sincronización.

No modificar los trabajos reales durante las pruebas visuales y funcionales.

Confirmar que la intervención no altera los datos, las reglas ni la configuración de producción.

## 20. Pruebas visuales responsive

Realizar pruebas automatizadas mediante Playwright o la infraestructura de navegador existente.

Anchos obligatorios:

- 320 px.
- 360 px.
- 375 px.
- 390 px.
- 414 px.
- 480 px.
- 768 px.
- 960 px.
- 1024 px.
- 1280 px.
- 1440 px.
- 1920 px.

Verificar especialmente:

- Dashboard.
- Navegación.
- Listado de trabajos.
- Filtros.
- Menús de acciones.
- Editor.
- Vista previa.
- Barra inferior.
- Notificaciones.
- Diálogos.
- Formulario de autenticación.

Comprobar ausencia de solapamientos, recortes, desbordamientos y controles inaccesibles.

Realizar capturas comparativas antes y después.

## 21. Criterios de aceptación desde la perspectiva de Lucía

Evaluar si una persona sin conocimientos técnicos puede realizar estas tareas:

1. Iniciar sesión.
2. Encontrar un trabajo.
3. Identificar su precio y estado.
4. Abrirlo para editar.
5. Modificar el precio o la descripción.
6. Comprobar la vista previa.
7. Guardar un borrador.
8. Publicar los cambios.
9. Comprender cuándo aparecen en la web.
10. Volver al listado sin perderse.

Minimizar pasos innecesarios.

El usuario debe poder distinguir claramente cada acción sin necesitar una explicación técnica.

La aceptación final de Lucía deberá obtenerse mediante su revisión personal.

No declarar esta aceptación basándose exclusivamente en pruebas automatizadas.

## 22. Control de versiones

Crear una rama independiente:

`feat/admin-3.1-professional-polish`

Partir del último estado estable que contiene el CMS operativo y la migración completada.

Preservar cualquier modificación existente del usuario.

Realizar commits organizados por responsabilidad.

No ejecutar una nueva migración.

No cambiar reglas de Firebase.

No alterar variables del CMS.

No realizar merge ni despliegue hasta que las mejoras visuales hayan sido revisadas y aprobadas.

## 23. Entregables

Generar:

- `docs/ADMIN_3_1_UI_AUDIT.md`
- `docs/ADMIN_3_1_DESIGN_SYSTEM.md`
- `docs/ADMIN_3_1_QA_REPORT.md`
- Capturas comparativas antes y después.
- Informe de accesibilidad.
- Informe responsive.
- Resultados de regresión funcional.
- Resumen de archivos modificados.
- Comparativa de rendimiento.
- URL de revisión local accesible desde la red Wi-Fi.
- Hash del commit.
- Riesgos o limitaciones pendientes.

Actualizar el manual de Lucía únicamente si cambian los pasos de interacción.

## 24. Gates de calidad

Evaluar:

- `PASS_ADMIN_VISUAL_POLISH`
- `PASS_ADMIN_RESPONSIVE`
- `PASS_ADMIN_ACCESSIBILITY`
- `PASS_ADMIN_FUNCTIONAL_REGRESSION`
- `PASS_CMS_INTEGRITY`
- `READY_FOR_LUCIA_REVIEW`

Mantener `PASS_LUCIA_ACCEPTANCE` pendiente hasta que Lucía confirme personalmente que la interfaz cumple sus expectativas.

## Instrucción final

Ejecutar la implementación completa.

No limitarse a elaborar recomendaciones, modificar colores o generar una maqueta conceptual.

El resultado debe ser una evolución visual significativa del administrador actual, con botones modernos, excelente legibilidad, diseño coherente, interacción cómoda y una experiencia profesional tanto en escritorio como en móvil.

La prioridad absoluta es conservar la estabilidad del CMS que acabamos de completar.

Queremos entregar a Lucía una herramienta que resulte agradable utilizar todos los días y que esté a la altura de un producto comercial profesional.
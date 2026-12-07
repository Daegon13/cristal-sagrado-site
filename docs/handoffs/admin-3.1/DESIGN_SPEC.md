# Especificación visual de Admin 3.1

Esta guía concreta la dirección del [encargo íntegro](REQUIREMENTS.md). Los valores son una base de implementación: cualquier ajuste para cumplir contraste, legibilidad o uso táctil debe registrarse en `PROGRESS.md` y en `docs/ADMIN_3_1_DESIGN_SYSTEM.md`.

## Tokens y contraste

| Token propuesto | Valor | Uso |
| --- | --- | --- |
| `--admin-bg` | `#151117` | fondo principal |
| `--admin-surface` | `#211A25` | sidebar, tarjetas y paneles |
| `--admin-surface-raised` | `#2B222C` | menús, diálogos y bloques destacados |
| `--admin-border` | `#45333F` | bordes discretos |
| `--admin-burgundy` | `#78324B` | marca y acentos sin texto pequeño |
| `--admin-burgundy-action` | `#923D59` | controles interactivos, sujetos a prueba de contraste |
| `--admin-gold` | `#E7C78E` | acentos, foco y resaltados |
| `--admin-text` | `#F5E9DC` | texto principal |
| `--admin-muted` | `#BFAEBC` | texto secundario legible |
| `--admin-success` | `#86C7A2` | estado visible/confirmado |

Crear tokens separados para estados ámbar, pendiente, neutro y error; elegir sus valores después de medir contraste contra las superficies reales. Comprobar WCAG 2.2 AA: al menos 4.5:1 para texto normal, 3:1 para texto grande y componentes esenciales. No asumir que un par de colores de la tabla ya cumple para todos los tamaños. Cada estado necesita etiqueta o icono con nombre, además del color.

## Tipografía, espacio y superficies

Usar la familia existente del administrador o una pila local robusta; evitar una descarga de fuente obligatoria. Escala: título de página 28–32 px en escritorio y 26 px en móvil; sección 20–22 px; título de tarjeta 16–18 px; cuerpo 14–16 px; metadata 12–14 px solo si supera contraste y legibilidad; campos móviles 16 px como mínimo para evitar zoom del navegador. Interlineado de 1.4–1.55 en texto y de 1.2–1.3 en títulos. Respetar ampliación de texto al 200 % sin cortar controles.

Tokens de espacio: 4, 8, 12, 16, 24 y 32 px. Radio sugerido: 8 px para campos, 12 px para botones, 16 px para tarjetas y diálogos. Sombras suaves en paneles elevados; usar borde y separación antes que sumar sombras. Un único ritmo de padding de tarjeta, ajustable de 16 px en móvil a 24 px en escritorio.

## Botones e iconos

Cuatro variantes: primario sólido para la siguiente acción clave, secundario para guardar borrador y comparar, neutro para volver/cancelar, sensible para archivar/despublicar/descartar. Altura táctil mínima 44 px y 44 × 44 px para iconos aislados. Un botón por estado principal; publicar y guardar borrador deben verse distintos. Mostrar `hover`, `focus-visible`, `active`, `disabled` y `loading` sin cambiar ancho. Durante una operación bloquear el doble envío y anunciar el resultado solo tras confirmación.

Utilizar SVG livianos con trazo y tamaño uniformes. Los iconos aislados necesitan nombre accesible; los decorativos, `aria-hidden`. El control compacto de acciones secundarias usa tres puntos, `aria-expanded` y un menú operable con teclado. No añadir una dependencia de iconos por comodidad.

## Estructura de escritorio

Encabezado con marca, «Administración», identidad humana breve y salida visible. Evitar correo largo permanente; mantenerlo disponible en un lugar accesible. Sidebar con Inicio, Mis trabajos y las cuatro categorías, estado activo único y separadores sutiles. Dashboard con métricas y accesos útiles, sin alterar su cálculo. Listado con nombre, categoría, precio, estado y acción principal claramente escaneables; acciones secundarias en menú. Filtros y búsqueda visibles, con resultado vacío explicativo.

Editor en dos columnas cuando quepan cómodamente. Campos de uso frecuente primero: nombre, precio, duración, descripción breve, etiquetas e ideal para. El resto en grupos semánticos; conservar condiciones comerciales relevantes y todos los campos actuales. Vista previa a la derecha, sticky solo si no crea desplazamientos anidados. Encabezado con nombre real, categoría, estado, cambios pendientes y Volver. Barra persistente con estado y acciones, dejando espacio al final del contenido.

## Estructura móvil

Una sola columna y un único scroll principal. Navegación compacta accesible que exponga todas las categorías y ubicación actual. Tarjetas reordenadas para priorizar nombre, precio, estado y Editar; menú secundario separado. Editor y preview alternables, con control explícito y visible. Barra de acciones ajustada a `env(safe-area-inset-bottom)` y al teclado virtual; el campo enfocado debe permanecer visible. Ningún menú, diálogo ni toast debe causar desborde horizontal global.

Puntos de revisión obligatorios: 320, 360, 375, 390, 414, 480, 768, 960, 1024, 1280, 1440 y 1920 px. Diseñar por espacio disponible y contenido, no por un modelo de teléfono. Probar al menos una orientación horizontal de móvil.

## Formularios, preview y mensajes

Labels siempre visibles y vinculados. Campos con altura, padding, borde, ayuda y errores consistentes; al validar, asociar error con el campo y colocar foco donde corresponde. Los grupos desplegables usan control semántico y mantienen valores. La preview conserva iframe y HTML/CSS reales del sitio público, con cuatro modos: tarjeta móvil/escritorio y ficha móvil/escritorio. El selector «Comparar con la versión visible ahora» separa borrador de contenido publicado.

Etiquetas de estado: visible en web (verde suave), borrador (ámbar), actualización pendiente (violeta/azul suave), despublicado y archivado (grises distintos en texto), error (rojo moderado). Diferenciar explícitamente «guardado en Firestore», «pendiente de actualizar la web» y «visible para clientes». Toasts en región viva apropiada para éxito, información y error; duración suficiente, sin cubrir botones. Diálogos de operaciones sensibles con consecuencia concreta, foco inicial y retorno de foco al cerrar.

## Movimiento y rendimiento

Transiciones discretas de 120–200 ms para color, foco y apertura; desactivarlas o reducirlas con `prefers-reduced-motion`. Skeleton solo ante espera perceptible. No usar animaciones de fondo ni consultas Firestore por cada tecla. Registrar tamaño de CSS/JS e inspeccionar tiempo de carga antes y después en el mismo entorno.

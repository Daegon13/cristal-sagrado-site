# Capturas de línea base

Capturas sanitizadas del Admin 3.0 previo al refinamiento. Son referencia visual, **no** evidencia de aceptación de 3.1 ni de una sesión real de Lucía. Se revisaron para excluir credenciales, datos privados, tokens y perfiles de navegador.

| Archivo | Superficie | Procedencia y límite |
| --- | --- | --- |
| [auth-desktop-1440.png](auth-desktop-1440.png) | formulario de acceso escritorio | Captura nueva del login público sin usuario ni contraseña. |
| [auth-mobile-390.png](auth-mobile-390.png) | formulario de acceso en ventana estrecha | Captura nueva de Chrome headless sin emulación móvil completa; el borde derecho aparece recortado. Usar solo como referencia aproximada y rehacer en P01 con CDP. |
| [list-mobile-390.jpg](list-mobile-390.jpg) | listado y navegación móvil | Copia de `docs/visual-qa/admin3-after-list-390.jpg`, generada con cuenta ficticia y 52 trabajos públicos aprobados en emulador. |
| [editor-mobile-390.jpg](editor-mobile-390.jpg) | editor y barra de acciones móvil | Copia de `docs/visual-qa/admin3-after-editor-390.jpg` del emulador demo. |
| [editor-desktop-1440.jpg](editor-desktop-1440.jpg) | editor, preview y barra escritorio | Copia de `docs/visual-qa/admin3-after-editor-1440.jpg` del emulador demo. |
| [preview-mobile-390.jpg](preview-mobile-390.jpg) | vista previa móvil | Copia de `docs/visual-qa/admin3-after-preview-390.jpg` del emulador demo. |

La barra de acciones y navegación aparecen dentro de las capturas de editor/listado; no existe una toma separada de cada una. **Faltan dashboard y listado escritorio actuales**, así como menús, toasts y diálogos. La sesión demo original no se transfiere a Cloud y no se reutiliza un perfil de navegador. P01 debe regenerar estas vistas en un emulador limpio, registrar fecha/anchos y añadir capturas sanitizadas antes de cambios de UI. La pantalla de login móvil también debe rehacerse con emulación de viewport real.

Las imágenes contienen únicamente texto comercial ya público del catálogo o un formulario de acceso vacío. No contienen borradores reales ni resultados de escrituras en producción. Antes de añadir nuevas capturas a Git, comprobar visualmente correos, campos, URL y paneles de desarrollo.

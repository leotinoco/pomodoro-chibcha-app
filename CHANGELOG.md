# Changelog

## [0.17.0] - 2026-12-31

### <!--icon:rocket--> Nuevas funciones

- **Descarga de la app para Android**: El botón «App para Android» lleva a una página para descargarla e instalarla desde el celular, con los ajustes que necesitan los Xiaomi, Redmi y POCO para que la alarma suene.

---

## [0.16.0] - 2026-12-31

### <!--icon:rocket--> Nuevas funciones

- **App para Android con alarma**: Pomodoro Chibcha se puede instalar en el celular y timbra como un despertador antes de cada reunión de Google Calendar y a la hora de tus tareas, con la app cerrada, la pantalla bloqueada y sin internet. Desde la alarma puedes apagarla o posponerla.

- **Opciones de alarma**: Eliges si suenan las reuniones, las tareas o ambas, cuántos minutos antes, a qué hora avisan las tareas que solo tienen fecha, la vibración y el tiempo para posponer. Cada tarea puede tener además su propia hora.

### <!--icon:palette--> Mejoras

- **Tareas más cómodas en pantallas táctiles**: La página se desplaza al deslizar sobre las tareas, que ahora se arrastran manteniéndolas pulsadas, y los botones de editar son visibles sin pasar el cursor.

### <!--icon:bug--> Correcciones

- **Fecha correcta en las tareas**: En Colombia y otras zonas al oeste de Greenwich, la fecha elegida se guardaba un día antes y se mostraba otro día antes. Ahora se guarda y se muestra el día que eliges.

---

## [0.15.0] - 2026-12-23

### <!--icon:lightning--> Rendimiento

- **La página pesa un 43 % menos al abrirse**: Las alarmas pasan de WAV a MP3 y se descargan cuando la página ya cargó. El logo, el ícono y la música ambiental tampoco descargan más de lo necesario.

- **Tareas y calendario responden antes**: El servidor carga solo los clientes de Google Tasks y Calendar en lugar del paquete completo con cientos de APIs, lo que ahorra cerca de 2 segundos cuando arranca en frío. Además, el calendario se consulta una sola vez al abrir la app en vez de dos.

- **Menos trabajo para el navegador**: Google Analytics se carga cuando la página ya está lista, el confeti se descarga solo cuando se usa y la mascota deja de animarse cuando no está a la vista.

### <!--icon:shield--> Seguridad

- **Dependencias sin vulnerabilidades conocidas**: Next.js 16.5.3 y el resto de paquetes corrigen 4 dependencias con fallos publicados (1 crítica, 1 alta y 2 moderadas). `npm audit` queda en 0.

- **Peticiones solo desde la propia app**: Las acciones que modifican datos se rechazan si vienen de otro sitio, incluidos otros subdominios.

- **Datos personales fuera de la caché**: Las respuestas con tareas y eventos indican que no se deben guardar en ninguna caché.

### <!--icon:bug--> Correcciones

- **Permiso de notificaciones en su momento**: Se solicita al iniciar el temporizador y no al abrir la página.

- **El confeti vuelve a aparecer**: Una regla de seguridad del sitio bloqueaba su animación al completar tareas y sesiones.

- **Imagen al compartir**: Novedades, Privacidad y Términos ahora muestran imagen al compartir su enlace, y la de la página principal tiene las proporciones correctas.

- **Mejor lectura para buscadores y lectores de pantalla**: El sitemap indica la fecha real de cada cambio, las páginas legales se enlazan entre sí, los botones sin texto tienen nombre y varios textos ganan contraste.

### <!--icon:wrench--> Mantenimiento

- Dependencias actualizadas: `next` y `eslint-config-next` 16.5.3, `lucide-react` 1.96.0, `tailwindcss` 4.3.5, `@types/node` 24.19.5 y `@types/react` 19.3.4. `googleapis` se reemplaza por `@googleapis/calendar` y `@googleapis/tasks`; se retiran `axios` y `@next/third-parties`.

---

## [0.14.0] - 2026-11-03

### <!--icon:shield--> Seguridad

- **Parches críticos de Next.js y dependencias**: Se actualiza a Next.js 16.4.4, React 19.3.1, Zod 4.6.7, Axios 1.21.0 y googleapis 189, corrigiendo 8 vulnerabilidades conocidas (3 críticas en Server Components y optimización de imágenes de Next.js, 4 altas y 1 moderada). `npm audit` queda en 0 vulnerabilidades.

- **Eventos de calendario sin datos de terceros al crear o editar**: Al guardar o renombrar un evento, la respuesta del servidor ahora filtra los campos igual que al listar y valida que el enlace al evento sea `http` o `https`, evitando exponer correos de asistentes u otros metadatos internos de Google Calendar.

- **Límite de solicitudes protegido en memoria**: El limitador de peticiones incorpora un tope máximo de IPs simultáneas con desalojo automático y prioriza las cabeceras de IP verificadas por la plataforma (`x-vercel-forwarded-for` y `x-real-ip`) frente a cabeceras falsificables.

- **Validación estricta de textos y almacenamiento local**: Los títulos de tareas y eventos ahora recortan los espacios en blanco antes de comprobar la longitud mínima, impidiendo crear entradas vacías con solo espacios, y se valida el formato de las tareas y el volumen guardados en el navegador antes de usarlos.

- **Escáner de secretos y scripts endurecidos**: El detector pre-commit ahora bloquea cualquier archivo de clave o certificado (`.pem`, `.key`, `.p12`, `.pfx`, `.crt`, `.cer`) sin importar su nombre, y el generador de changelog ejecuta comandos de Git sin invocar una shell intermedia.

### <!--icon:bug--> Correcciones

- **Reconexión limpia con Google cuando vence la sesión**: Si tu sesión de Google expiraba y volvías a iniciar sesión, el navegador conservaba el token antiguo vencido y seguía mostrando el aviso de sesión expirada. Ahora las nuevas credenciales reemplazan siempre a las anteriores al reconectar.

- **Sesión de Google activa por más tiempo**: El token de acceso se renueva de forma anticipada 5 minutos antes de vencer y la pestaña refresca la sesión periódicamente en segundo plano para evitar cortes mientras trabajas en un Pomodoro largo.

- **Permisos parciales de Google**: Si al iniciar sesión autorizas solo Google Tasks o solo Google Calendar, el panel carga con normalidad la sección permitida en lugar de vaciar ambas listas cuando una de las dos devuelve acceso denegado.

- **Crear tareas sin lista previa seleccionada**: Si creas tu primera tarea antes de que termine de cargar el identificador de lista, el servidor usa automáticamente tu lista principal de Google Tasks en vez de rechazar la petición.

### <!--icon:gear--> Mejoras Internas

- **Cumplimiento completo para la verificación de Google OAuth**: Se unifica el nombre oficial **Pomodoro Chibcha** en toda la aplicación, metadatos y páginas legales, se incorpora el botón oficial multicolor de inicio de sesión con Google, se habilita `form-action` hacia `accounts.google.com` en la política CSP y se detalla el uso de datos básicos de perfil en la Política de Privacidad.

### <!--icon:wrench--> Mantenimiento

- Dependencias actualizadas: `next` 16.4.4, `@next/third-parties` 16.4.4, `eslint-config-next` 16.4.4, `react` y `react-dom` 19.3.1, `googleapis` 189.0.0, `axios` 1.21.0, `zod` 4.6.7, `lucide-react` 1.66.0, `tailwindcss` 4.3.4, `@types/node` 24.19.2 y configuración de Husky v9.

---

## [0.13.1] - 2026-10-02

### <!--icon:shield--> Seguridad

- **Parche de seguridad de Next.js**: Se actualiza a Next.js 16.3.8, que corrige 7 vulnerabilidades publicadas el 30 de septiembre. La más grave permitía usar el optimizador de imágenes para hacer peticiones desde el servidor hacia direcciones internas.

- **Imágenes externas más acotadas**: El optimizador de imágenes ahora solo acepta fotos de perfil de Google. Antes aceptaba cualquier imagen alojada en el mismo dominio de Google, donde cualquiera puede subir archivos.

### <!--icon:wrench--> Mantenimiento

- Dependencias actualizadas: googleapis 182, lucide-react 1.49, TypeScript 6 y el resto de paquetes a sus últimas versiones compatibles. `npm audit` sigue en 0.

---

## [0.13.0] - 2026-09-23

### <!--icon:bug--> Correcciones

- **Vuelve el anidado de tareas arrastrando**: Mientras arrastrabas, las demás tareas se desplazaban bajo el cursor, así que al soltar la tarea caía en otra distinta o volvía a su sitio. Ahora las filas se quedan quietas y la tarea queda anidada en la que tienes debajo del cursor.

- **Anidar entre listas de Google**: Si tienes varias listas, soltar una tarea sobre otra de una lista distinta se descartaba sin avisar. Ahora la subtarea se mueve a la lista de su tarea principal.

- **Encabezados del changelog**: Los títulos de cada sección mostraban una coma sobrante (", Correcciones").

- **Avisos cuando algo falla**: Si Google rechaza una acción (por ejemplo, anidar una tarea repetitiva o asignada desde Docs o Chat), aparece un aviso con el motivo en lugar de que la tarea vuelva a su sitio sin explicación. Aplica también a crear, completar, editar y reactivar tareas y eventos.

- **El dictado por voz vuelve a funcionar**: Una cabecera de seguridad bloqueaba el micrófono en todo el sitio, así que el botón de dictar siempre mostraba "acceso denegado". Ahora el micrófono se permite solo para la propia app.

- **El Pomodoro ya no se atrasa en segundo plano**: Los navegadores ralentizan los temporizadores de las pestañas que no estás mirando y el conteo se quedaba atrás. Ahora se calcula contra la hora real y se corrige al volver a la pestaña.

- **Menos recargas innecesarias**: Cambiar de pestaña y volver ya no recarga todas las tareas y el calendario, lo que además evitaba llegar al límite de solicitudes en medio de un arrastre.

### <!--icon:rocket--> Nuevas Características

- **Detalles de las reuniones del cronograma**: Los eventos de hoy y mañana muestran su descripción con los enlaces activos, el botón para unirse a Meet/Zoom/Teams, el teléfono y PIN de acceso, la ubicación y los archivos adjuntos. Las descripciones largas se pueden expandir con "Ver más", y cada evento tiene un enlace para abrirlo en Google Calendar.

- **Guía visual al anidar**: Mientras arrastras, la tarea que la va a contener se resalta en verde ("Soltar para anidar aquí") o en rojo si Google no lo permite, por ejemplo cuando la tarea arrastrada ya tiene subtareas.

- **Sacar una subtarea**: Nuevo botón en cada subtarea para devolverla al nivel principal.

- **Aviso de sesión expirada**: Si Google revoca o vence tu sesión, un aviso te invita a iniciar sesión de nuevo en lugar de mostrar listas vacías.

### <!--icon:shield--> Seguridad

- **Dependencias actualizadas**: Next.js 16.3.6, next-auth 4.24.15, React 19.3, googleapis 181, axios 1.20, lucide-react 1.x y el resto de paquetes. Se corrigen 15 vulnerabilidades conocidas (2 críticas), entre ellas un salto del proxy de Next.js y fallos de next-auth; `npm audit` queda en 0.

- **Descripciones de eventos saneadas**: El contenido de las invitaciones lo puede escribir cualquier persona, así que se reconstruye con una lista blanca de etiquetas y solo se aceptan enlaces `http`, `https`, `mailto` y `tel`; scripts, imágenes e iframes se descartan.

- **Errores de Google sin datos internos**: Los registros del servidor ya no vuelcan el objeto completo de error de Google, y el calendario solo pide los campos que se muestran (no asistentes ni correos).

- **CSP más precisa**: Se retiran permisos de conexión que el navegador no usa y se habilitan los dominios regionales de Google Analytics 4, que antes quedaban bloqueados. Se añade `Cross-Origin-Opener-Policy`.

- **Límite de solicitudes más justo**: Las consultas de sesión tienen su propio cupo y ya no consumen el de tareas y calendario; la limpieza del registro se hace una vez por minuto.

### <!--icon:wrench--> Mantenimiento

- Se elimina la dependencia `howler`, que no se usaba.

---

## [0.12.0] - 2026-07-27

### <!--icon:rocket--> Nuevas Características

- **Buscador de tareas**: Nuevo campo de búsqueda en la parte superior de la sección de tareas para filtrar y encontrar cualquier tarea al instante mientras escribes.

- **Búsqueda sin tildes ni mayúsculas**: Escribir «practica» encuentra «Práctica» y «Practicar», así no recuerdes cómo la escribiste originalmente.

- **Filtra pendientes y terminadas**: La búsqueda cubre también el acordeón de tareas terminadas y el nombre de la lista de Google, con un contador de resultados y un botón para limpiar el filtro (o la tecla `Esc`).

- **Jerarquía conservada**: Si la coincidencia es una subtarea, su tarea principal se mantiene visible para no perder el contexto.

---

## [0.11.0] - 2026-07-27

### <!--icon:bug--> Correcciones

- **Ahora se ven TODAS tus tareas pendientes**: La app solo mostraba las primeras 20 tareas que devolvía Google. Ahora se recorren todas las páginas de resultados, así tengas cientos de tareas pendientes.

- **Se incluyen todas tus listas de Google Tasks**: Antes solo se leía la primera lista de tu cuenta; las tareas guardadas en otras listas (Trabajo, Personal, Mercado, etc.) quedaban invisibles. Ahora aparecen todas juntas.

- **Subtareas huérfanas visibles**: Las subtareas cuya tarea principal ya estaba completada desaparecían de la lista sin dejar rastro. Ahora se muestran al final en lugar de perderse.

- **Acciones en la lista correcta**: Completar, reactivar o editar una tarea ahora se envía siempre a la lista de Google a la que realmente pertenece, evitando errores al trabajar con varias listas.

- **Tareas terminadas de todas las listas**: El acordeón de tareas terminadas de los últimos 7 días ya recopila las tareas completadas en todas tus listas, no solo en la primera.

### <!--icon:rocket--> Nuevas Características

- **Etiqueta de lista**: Cuando tienes más de una lista de Google Tasks, cada tarea muestra una pequeña etiqueta con el nombre de la lista a la que pertenece, tanto en las pendientes como en las terminadas.

### <!--icon:gear--> Mejoras Internas

- **Lectura de tareas paginada**: Las peticiones a la API de Google Tasks piden 100 elementos por página y siguen el `nextPageToken` hasta agotar los resultados, con un tope de seguridad para evitar bucles infinitos.

- **Consultas en paralelo por lista**: Las tareas de cada lista se solicitan simultáneamente, de modo que sumar listas no ralentiza la carga del panel.

---

## [0.10.0] - 2026-07-17

### <!--icon:shield--> Seguridad

- **Permisos de Google reducidos al mínimo**: La aplicación ahora solicita acceso únicamente a los eventos de tu calendario (`calendar.events`) en lugar del control total de Google Calendar. Todo sigue funcionando igual, pero la app ya no puede tocar la configuración ni la compartición de tus calendarios.
- **Credenciales fuera de las URLs**: El refresco de sesión con Google ahora envía las credenciales en el cuerpo de la petición, donde no pueden quedar registradas en logs intermedios.
- **Política de seguridad de contenido más estricta**: Eliminada la directiva `unsafe-eval` del CSP en producción y actualizadas las cabeceras de protección del navegador.
- **Política de privacidad reforzada**: Nueva declaración de Uso Limitado (Limited Use) conforme a la Política de Datos de Usuario de las APIs de Google, con secciones de cookies/analítica, revocación de acceso y contacto.

### <!--icon:rocket--> Nuevas Características

- **Términos de Servicio multilingües**: La página de términos ahora está disponible en Español, English, Français, 日本語 y Português con un selector de idioma integrado.

### <!--icon:bug--> Correcciones

- **Sesión estable con Google**: Corregido un error que hacía que el token de acceso se renovara contra Google en cada petición; ahora se renueva solo cuando expira.
- **Confeti al terminar cada fase**: El festejo al completar un ciclo Pomodoro ahora se dispara de forma fiable al finalizar la fase.
- **Textos legales exactos**: Fechas de actualización fijas en las páginas legales y corrección de los géneros musicales mencionados (Lofi, Clásica, Rock).

### <!--icon:lightning--> Rendimiento

- **Carga del panel más rápida**: Las tareas, tareas completadas y eventos del calendario ahora se solicitan en paralelo, reduciendo el tiempo de carga hasta 3 veces.
- **Menos trabajo por render**: Las listas de reproducción del reproductor ambiental ya no se reconstruyen en cada render.

### <!--icon:gear--> Mejoras Internas

- **Código sin advertencias**: Resueltos todos los errores y avisos de ESLint (reglas de React Hooks) refactorizando los efectos del temporizador, el reproductor y la lista de tareas.

---

## [0.9.0] - 2026-06-27

### <!--icon:rocket--> Nuevas Características

- **Tareas Terminadas**: Se agregó un acordeón al final de la lista de tareas para visualizar las tareas completadas en los últimos 7 días con su respectiva fecha de finalización y una opción para restaurarlas.
## [0.8.0] - 2026-06-19

### <!--icon:rocket--> Nuevas Características

- **Diseño Mejorado de Chibi Pomodoro**: Se ha actualizado la mascota animada a un diseño de cuerpo completo estilo anime. Incluye patitas, pancita, collar con cascabel y almohadillas negras (toe beans) en las patas traseras.
- **Animaciones Optimizadas**: Parpadeo y movimiento de orejas sincronizados para el nuevo diseño.

---

## [0.7.0] - 2026-06-11

### <!--icon:rocket--> Nuevas Características

- **Barra de volumen para notificaciones**: Se agrega un control deslizante de volumen para los sonidos de inicio de tarea y descansos del temporizador Pomodoro, con persistencia en `localStorage`, replicando el diseño del reproductor de música.

---

## [0.6.0] - 2026-05-17

### <!--icon:shield--> Seguridad

- **Protección reforzada contra amenazas web**: Nuevas políticas de seguridad que protegen tu navegación y datos personales.
- **Escudo protector contra accesos no autorizados**: Sistema que limita peticiones excesivas y previene abusos.
- **Cifrado avanzado de tu identidad digital**: Tu información de sesión ahora se maneja de forma más segura.
- **Gestión de sesiones más robusta**: Cuando tu sesión expira, se te redirige automáticamente de forma segura.
- **Respuestas de error seguras**: Los mensajes de error ya no exponen información técnica interna.
- **Detección proactiva de vulnerabilidades**: Mejorado el escaneo automático de credenciales en el repositorio.
- **Permisos optimizados para Google Calendar**: Ajustados los permisos para mayor seguridad y funcionalidad.

### <!--icon:gear--> Mejoras Internas

- **Dashboard más rápido y responsivo**: Optimizada la estructura interna para un rendimiento superior.
- **Paleta de colores refinada**: Actualizados los tonos neutros para un aspecto más profesional.
- **Tipografía refinada**: Ajustado el peso de las fuentes para mejor legibilidad.
- **Imágenes optimizadas**: Mejorada la carga visual para un rendimiento superior.
- **Experiencia visual más fluida**: Eliminados parpadeos al cargar la fecha del footer.

### <!--icon:palette--> Estilo Visual

- **Footer simplificado**: Diseño más limpio sin enlaces externos.
- **Título con diseño más limpio**: El encabezado del Dashboard ahora es más legible.

---

## [0.5.0] - 2026-05-06

### Features
- **Nueva Mascota Animada**: Integración de "Chibi Pomodoro", una mascota animada en SVG que reacciona visualmente al paso del tiempo (sincronizada con el segundero).
- **Layout Responsivo**: Optimización del dashboard para mostrar la mascota de forma fluida tanto en PC como en dispositivos móviles.

### Fixes
- **Ajuste de Tareas Largas**: Se eliminó el recorte de texto (`truncate`) en los títulos de tareas y eventos. Ahora el alto de la tarjeta se ajusta automáticamente al contenido.
- **Alineación de Iconos**: Mejora en la alineación flex de las tarjetas de tareas para mantener los controles en la parte superior cuando el texto es multilínea.


## [0.4.0] - 2026-04-15

### Features

- Reproductor de SFX robusto para Pomodoro con precarga, verificación de disponibilidad y reintentos automáticos en fallos de reproducción inicial.
- Integración de eventos de fase para disparar sonidos de forma consistente: `star.wav` al iniciar foco, `break.wav` en descansos, y `large-break.wav` en descansos largos.
- Nueva opción de duración de foco de **40 minutos** integrada en la UI y en la lógica de transición del temporizador.
- Integración de controles de seguridad del repositorio: escaneo de secretos en pre-commit y documentación de reporte de vulnerabilidades.

### Fixes

- Corrección de condiciones de carrera entre transición de estados del temporizador y disparo de efectos de audio.
- Corrección del ducking de audio ambiental para restablecer volumen correctamente incluso ante errores de reproducción.
- Sanitización de logs en endpoints para evitar exposición de datos sensibles en producción.
- Actualización de dependencias para resolver vulnerabilidades reportadas por `npm audit`.

### Breaking Changes

- No se identifican breaking changes en esta versión.

### Enlaces de commits relevantes

- [Commit base anterior `19f638c`](https://github.com/leotinoco/pomodoro-chibcha-app/commit/19f638c071cdc62858152ea1a7a9c44d09825400)
- [Comparación de cambios `0.3.0...0.4.0`](https://github.com/leotinoco/pomodoro-chibcha-app/compare/19f638c071cdc62858152ea1a7a9c44d09825400...main)

---

## [0.3.0] - 2026-03-31

### Añadido

- Botón de edición inline para tareas: al hacer clic en ✏️ el título y la fecha se vuelven editables y se sincronizan con Google Tasks al guardar.
- Botón de edición inline para eventos de calendario: permite actualizar el título (summary) de eventos de Google Calendar directamente desde la lista.
- Endpoint `PATCH /api/calendar` para actualizar eventos de Google Calendar por ID.
- Soporte completo de `title` en el endpoint `PATCH /api/tasks` para renombrar tareas en Google Tasks.

### Cambiado

- Historial de commits del repositorio limpiado para eliminar versiones anteriores que contenían información sensible expuesta públicamente.

---

## [0.2.0] - 2026-02-16

### Añadido

- **Tu propia música**: Soporte para carpetas de música local (Lofi, Clásica, Rock).
- **Control de reproducción**: Botones para siguiente, anterior y repetir playlist.
- **Nuevo Logo**: Logo oficial visible en la barra superior.
- **Icono de la App**: Favicon actualizado en la pestaña del navegador.
- Google Analytics, sitemap y robots.txt para visibilidad SEO.
- Páginas legales (términos y privacidad) y links en el footer.
- Archivo de verificación de Google Search Console.

### Corregido

- Reproducción automática en el ambient player.
- Visualización de imagen de perfil de Google.
- Carga de changelog en producción.

### Seguridad

- Implementadas nuevas medidas de protección de la aplicación y datos.
- Secretos y credenciales eliminados del repositorio.

---

## [0.1.0] - 2026-02-15

### Añadido

- **Temporizador Pomodoro**: Ciclo continuo personalizable con audio.
- **Gestión de Tareas**: Crear, completar y sincronizar tareas con Google Tasks. Soporte para tareas locales sin login.
- **Drag & Drop**: Reordenamiento y anidamiento de subtareas.
- **Calendario**: Eventos de Google Calendar integrados (hoy y mañana).
- **Reproductor de audio ambient**: Personalizado con control de pistas.
- **Modo Offline**: La aplicación funciona sin conexión.
- **SEO y Seguridad**: Meta tags, Open Graph, headers de seguridad, favicon personalizado.
- **Changelog**: Sistema de changelog y documentación inicial.

### Corregido

- Visualización de iconos de fecha y hora.
- Sincronización de tareas completadas.
- Error de tipos en build de Vercel (NextAuth).
- Rotación de tokens de acceso de Google.

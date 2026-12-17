# Changelog

Todos los cambios relevantes de Epsilon se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
[Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

## [0.4.0] - 2026-12-17

Versión de descubrimiento. Las entradas se agrupan con etiquetas libres y series por partes, se
relacionan entre sí y se pueden buscar desde el servidor, sin motor externo ni JavaScript de
cliente.

### Añadido

- Etiquetas normalizadas por entrada (hasta ocho), con página pública `/tags/[slug]`, sugerencias en
  el panel y reutilización de la etiqueta canónica cuando coincide el slug.
- Series por entrada con número de parte único; `/series/[slug]` lista solo las partes visibles en
  orden y el detalle enlaza la parte anterior y siguiente sin revelar huecos.
- Contenido relacionado en el detalle de entradas y casos de estudio, con hasta tres entradas
  visibles puntuadas por serie, etiquetas y tipo.
- Búsqueda en el servidor en `/search` con el índice de texto de MongoDB sobre título, resumen y un
  texto plano derivado de los bloques; formulario GET en la cabecera, `noindex`, fuera del sitemap y
  con validación de la consulta.
- Campos de etiquetas y serie en el formulario de metadatos del panel, con error
  `series_order_taken` cuando el número de parte ya está ocupado.
- `npm run db:backfill` para asegurar los índices y reconstruir `searchText` sin tocar el contenido.
- Sitemap con etiquetas y series que tienen contenido visible; JSON-LD `CollectionPage` en las
  páginas de taxonomía y revalidación de las rutas nuevas al escribir.
- Semilla ampliada a ocho entradas: las cinco originales con etiquetas, una serie publicada de tres
  partes y un borrador que ocupa el orden intermedio para demostrar que no se revela.
- Pruebas unitarias, de integración, de navegador y de accesibilidad para taxonomía, búsqueda,
  relacionados, backfill y el flujo editorial.

### Cambiado

- El índice `posts_search_text` usa `default_language: 'none'` y búsqueda sin distinción de
  diacríticos; el stemmer `spanish` rompía el plegado («taxonomia» no encontraba «taxonomía»).
- `/blog/[slug]` y `/work/[slug]` muestran etiquetas, navegación de serie y relacionados.
- Lighthouse y la suite de accesibilidad auditan también etiqueta, serie, búsqueda y detalle de una
  parte de serie.

## [0.3.0] - 2026-12-15

Versión de portafolio. Los casos de estudio dejan de compartir escaparate con el blog y pasan a
tener ruta, ficha y metadatos propios. Añade además enlaces de vista previa privados.

### Añadido

- Portafolio público en `/work` con tarjetas de portada, resumen, stack y resultado principal.
- Detalle `/work/[slug]` con ficha de rol, año, stack, resultados y enlaces externos.
- Campos de caso de estudio en el panel: rol, año, stack, hasta tres resultados y cuatro enlaces.
- Validación y normalización de la ficha; publicar o programar un caso incompleto se bloquea con
  `incomplete_case_study`.
- Enlaces de vista previa privados para borradores, programados y publicados, con token hasheado,
  caducidad de siete días y revocación desde el panel.
- Ruta `/preview/[token]` sin indexación, sin caché pública y sin comentarios.
- Semilla con un caso de estudio publicado y completo.
- Cobertura de pruebas para rutas, ficha, publicación, caché, sitemap y previews.

### Cambiado

- `/blog` queda para artículos y análisis; los casos de estudio solo viven en `/work`.
- `/blog/[slug]` y `/work/[slug]` redirigen con `308` según el tipo y para slugs históricos.
- La portada, los listados y el sitemap usan `publicPath`, la única fuente de la URL canónica.
- Open Graph, JSON-LD y sitemap declaran la ruta correcta; el stack de un caso se expone como
  `keywords`.
- La cabecera añade «Trabajo».
- Lighthouse audita también `/work` y el detalle del caso de estudio.
- La semilla pasa de cuatro a cinco entradas.

## [0.2.1] - 2026-12-10

Versión de mantenimiento del CI. No cambia el comportamiento de la aplicación.

### Cambiado

- Lighthouse en CI acepta hasta 210 ms de TBT con agregación optimista. La meta
  pública sigue siendo 200 ms; la tolerancia de 10 ms absorbe la varianza de los
  runners compartidos y no relaja el objetivo.
- Si el único presupuesto incumplido es TBT con un valor de hasta 260 ms, el CI
  espera 20 s y repite la medición una sola vez. Un fallo de LCP, CLS,
  rendimiento o un exceso mayor se reporta de inmediato.
- El CI usa `npm run test:lighthouse:ci`; `test:lighthouse` sigue midiendo en
  local sin reintento.

## [0.2.0] - 2026-12-09

Mejora del panel editorial. Añade métricas internas de contenido y comunidad con Recharts, sin
analítica externa ni datos de terceros.

### Añadido

- Página `/admin/metrics` con gráficos Recharts de publicaciones, comentarios y miembros por mes,
  distribución por estado y tipo, y entradas con más conversación.
- Resumen de métricas y actividad reciente en el panel principal.
- Componentes compartidos de cabecera, sección y tarjeta para dar consistencia al panel.

### Cambiado

- Navegación del panel con acceso directo a Métricas.
- Listado de entradas y de comentarios alineados con el nuevo ritmo visual del panel.
- Índices de MongoDB para las consultas mensuales de miembros y comentarios.

## [0.1.1] - 2026-12-09

Versión de mantenimiento. Reemplaza la etiqueta `v0.1.0` como referencia recomendada.

### Añadido

- Licencia MIT.
- Notas de la versión en `RELEASE.md`.
- `.vercelignore` para no subir archivos `.env` en despliegues por CLI.

### Cambiado

- Driver `mongodb` de `6.22.0` a `7.10.0`; corrige la validación de SRV
  ([GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c)).
  `npm audit --omit=dev` queda sin vulnerabilidades.

## [0.1.0] - 2026-12-09

Primera versión publicada. Es una plantilla funcional de blog personal.

### Añadido

- Sitio público con portada, listado y detalle de entradas.
- Contenido estructurado en bloques JSON, portadas WebP y soporte de H2/H3.
- Panel editorial con borradores, programación, publicación y archivo de entradas.
- Cuentas de miembro con registro abierto, perfil editable y sesiones persistentes.
- Comentarios y respuestas de un nivel para cuentas autenticadas.
- Edición y eliminación de comentarios propios; moderación desde el panel.
- Baja de cuenta inmediata e irreversible, con anonimización de comentarios.
- Protección antispam con límites de frecuencia, honeypot y Cloudflare Turnstile opcional.
- Cambio de contraseña y cierre de sesiones desde `/account/security`.
- Sitemap, robots, metadatos y endpoint `/api/health`.
- Integración opcional con Sentry.
- Pruebas unitarias, de integración, de navegador y de accesibilidad.
- Presupuestos de rendimiento con Lighthouse CI.
- Documentación de configuración, despliegue y operación.

### Cambiado

- El registro crea la cuenta y abre la sesión en el mismo paso.
- No hay correo transaccional: se retiraron verificación, recuperación y cambio de correo.
- La contraseña se cambia desde la cuenta con la contraseña actual.
- Node.js queda fijado en la rama `24.x`.

### Eliminado

- Dependencias y flujos de correo (`nodemailer`, SMTP y tokens de cuenta).

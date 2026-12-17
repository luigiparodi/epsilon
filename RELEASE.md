# Epsilon 0.4.0

**Fecha:** 2026-12-17
**Etiqueta:** `v0.4.0`
**Licencia:** MIT

Versión de descubrimiento. Las entradas se agrupan con etiquetas libres y series por partes, se
relacionan entre sí y se pueden buscar desde el servidor, sin motor externo ni JavaScript de
cliente.

## Cambios desde 0.3.0

### Taxonomía y series

- Etiquetas normalizadas por entrada (hasta ocho de 1–30 caracteres), con deduplicación por slug y
  reutilización de la etiqueta canónica.
- Página pública `/tags/[slug]` con paginación, canónica y `404` si ninguna entrada visible usa la
  etiqueta.
- Serie única por entrada con título, slug y número de parte entero positivo; el índice único
  parcial impide dos partes con el mismo orden.
- Página pública `/series/[slug]` que lista solo las partes visibles en orden consecutivo y `404`
  si no hay ninguna.
- Campos de etiquetas con sugerencias y de serie en el formulario de metadatos del panel; el error
  `series_order_taken` se muestra en el campo cuando el número de parte ya está ocupado.

### Relacionados

- Sección «Contenido relacionado» en el detalle de entradas y casos de estudio, con hasta tres
  entradas visibles puntuadas por serie (+3), etiquetas compartidas (+2) y mismo tipo (+1), con
  desempate por fecha y relleno con las recientes del mismo tipo.
- Etiquetas enlazadas y navegación anterior/siguiente dentro de la serie en el detalle; las partes
  no publicadas no aparecen ni dejan huecos visibles.

### Búsqueda

- Página dinámica `/search` con formulario GET en la cabecera, instrucción para consultas de menos
  de dos caracteres, límite de 100 caracteres y paginación de resultados.
- Índice de texto `posts_search_text` sobre título, resumen y un texto plano derivado de los
  bloques (sin código), con pesos 10/5/1, `default_language: 'none'` y búsqueda sin distinción de
  diacríticos.
- Solo entradas visibles; orden por relevancia y fecha descendente. `/search` declara `noindex`,
  no tiene canónica y queda fuera del sitemap.
- Comando `npm run db:backfill` para asegurar los índices y reconstruir `searchText` de contenido
  existente sin modificar el contenido; es idempotente.

### SEO, semilla y calidad

- Sitemap con etiquetas y series que tienen contenido visible; JSON-LD `CollectionPage` en las
  páginas de taxonomía y revalidación de `/tags/[slug]`, `/series/[slug]` y el sitemap al escribir.
- Semilla ampliada a ocho entradas: las cinco originales con etiquetas, una serie publicada de tres
  partes de «Construir Epsilon» y un borrador que ocupa el orden intermedio para comprobar que no
  se revela.
- Lighthouse, axe y las pruebas de navegador cubren etiqueta, serie, búsqueda, detalle de una parte
  de serie y el flujo editorial completo de etiquetas, sugerencias, series y orden ocupado.

## Requisitos

- Node.js 24.x y npm.
- MongoDB Atlas, o MongoDB local con replica set.
- Una URL pública para producción.

## Contenido

- Blog público con portada, listado y detalle de artículos y análisis.
- Portafolio de casos de estudio con ficha estructurada.
- Etiquetas, series por partes, contenido relacionado y búsqueda en el servidor.
- Panel editorial con borradores, programación, publicación, archivo, etiquetas y series.
- Vistas previas privadas con expiración y revocación.
- Métricas internas de contenido y comunidad en `/admin/metrics`.
- Cuentas de miembro con registro abierto y sesión automática.
- Perfil editable, cambio de contraseña y cierre de sesiones.
- Comentarios y respuestas de un nivel, con edición y baja propias.
- Moderación de comentarios desde el panel.
- Baja de cuenta inmediata e irreversible, con anonimización.
- Antispam con límites, honeypot y Turnstile opcional.
- Sitemap, robots, metadatos y `/api/health`.
- Sentry opcional y presupuestos de rendimiento con Lighthouse CI.
- Pruebas unitarias, de integración, de navegador y de accesibilidad.
- Licencia MIT.

## Instalación rápida

```bash
git clone https://github.com/luigiparodi/epsilon.git
cd epsilon
npm install
cp .env.example .env
```

Completa `.env`:

```env
APP_ENV=development
SITE_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority&appName=epsilon
MONGODB_DB=epsilon_dev
ADMIN_EMAIL=tu-correo@dominio.com
ADMIN_PASSWORD=una-clave-local
```

Después:

```bash
npm run db:check
npm run db:seed
npm run dev
```

El blog queda en `http://localhost:3000`, el portafolio en `/work`, la búsqueda en `/search` y el
panel en `http://localhost:3000/admin/login`.

## Despliegue

La guía completa está en [Instalación y despliegue](docs/setup.md#despliegue). En resumen, para
Vercel:

- Framework Next.js, Node.js 24.x y directorio raíz `./`.
- `APP_ENV=production`, `SITE_URL`, `MONGODB_URI`, `MONGODB_DB=epsilon_prod`, `ADMIN_EMAIL` y
  `ADMIN_PASSWORD` en el scope Production.
- Ejecutar `npm run db:seed` una vez contra `epsilon_prod`; si ya había contenido de una versión
  anterior, ejecutar después `npm run db:backfill` para reconstruir `searchText` e índices.
- Verificar `/api/health`, `/work`, `/tags/arquitectura`, `/series/construir-epsilon`, `/search` y
  entrar a `/admin/metrics`.

## Verificación de la versión

Antes de etiquetar se ejecutaron:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:lighthouse
npm audit --omit=dev
```

Resultados:

- `lint` y `typecheck` sin errores.
- 253 pruebas unitarias y 130 de integración en verde, estas últimas contra bases aisladas
  `epsilon_test_*`.
- Build de producción correcto con `/tags/[slug]`, `/series/[slug]` y `/search` en el árbol de
  rutas.
- 65 pruebas de navegador en verde, incluida accesibilidad con axe sobre etiqueta, serie, búsqueda
  y detalle de una parte de serie.
- JS de primera carga del detalle: 143.6 KB gzip.
- Lighthouse: rendimiento 98–100; LCP mediano de 758 ms en `/`, 1337 ms en `/blog`, 1377 ms en
  el detalle de entrada, 1362 ms en el detalle de una parte de serie, 1348 ms en
  `/tags/arquitectura`, 753 ms en `/series/construir-epsilon`, 1395 ms en `/search`, 1310 ms en
  `/work` y 784 ms en el detalle del caso; TBT de 10/0/25/4/0/0/0/0/12 ms con la agregación
  optimista; CLS 0.0002. Los veintisiete informes cumplen los presupuestos.
- `npm audit --omit=dev`: 0 vulnerabilidades.

Las pruebas de integración se omiten si no hay `MONGODB_TEST_URI` configurada. En local, Lighthouse
se ejecutó con el shell headless de Playwright; el ejecutable completo de Chrome añadió ruido de TBT
en este equipo sin cambiar el JavaScript servido.

## Limitaciones conocidas

- No hay correo transaccional ni recuperación de contraseña por correo. Si se olvida la contraseña,
  la cuenta administradora debe actualizar el hash en la base o pedir una cuenta nueva.
- Las métricas describen contenido y comunidad, no audiencia: no hay visitas ni páginas vistas.
- La semilla crea ocho entradas de ejemplo; se pueden borrar desde el panel.
- La fusión o el renombrado masivo de etiquetas, los sinónimos y el autocompletado quedan fuera de
  0.4; las etiquetas se normalizan y se reutiliza la forma canónica por slug.
- La búsqueda usa el índice de texto de MongoDB, no Atlas Search; si el catálogo o la relevancia lo
  exigen se podrá evaluar más adelante sin cambiar las rutas.
- Los enlaces de vista previa se muestran en claro una sola vez; si se pierden, hay que revocarlos y
  crear otros.
- Las pruebas de integración requieren `MONGODB_TEST_URI` apuntando a una base aislada; sin ella se
  omiten.

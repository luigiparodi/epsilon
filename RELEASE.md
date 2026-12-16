# Epsilon 0.3.0

**Fecha:** 2026-12-15
**Etiqueta:** `v0.3.0`
**Licencia:** MIT

Versión de portafolio. Los casos de estudio dejan de vivir dentro del archivo del blog: tienen
ruta, ficha y metadatos propios, y el blog queda para artículos y análisis. Añade enlaces de vista
previa privados para revisar borradores sin publicarlos.

## Cambios desde 0.2.1

### Portafolio

- Índice `/work` con tarjetas de portada, resumen, stack y resultado principal.
- Detalle `/work/[slug]` con ficha de rol, año, stack, resultados y enlaces externos.
- Campos de portafolio en el panel editorial: rol, año, stack, hasta tres resultados y cuatro
  enlaces.
- La publicación o programación de un caso de estudio sin rol, año o stack se bloquea con la razón
  `incomplete_case_study`.
- `/blog` filtra `article` y `deep_dive`; `/work` filtra `case_study`.
- `/blog/[slug]` y `/work/[slug]` redirigen con `308` cuando el tipo no corresponde a la sección o
  cuando el slug es histórico.
- Open Graph, JSON-LD, sitemap y caché usan la ruta canónica y el tipo; el stack del caso se expone
  como `keywords`.
- La cabecera incorpora «Trabajo» y la semilla crea un caso de estudio publicado y completo.

### Vistas previas

- Enlaces privados para borradores programados y publicados, creados desde el panel.
- Token de 32 bytes, guardado solo como SHA-256, con caducidad de siete días y revocación manual.
- `/preview/[token]` no se indexa, no usa la caché pública y no muestra comentarios.

## Requisitos

- Node.js 24.x y npm.
- MongoDB Atlas, o MongoDB local con replica set.
- Una URL pública para producción.

## Contenido

- Blog público con portada, listado y detalle de artículos y análisis.
- Portafolio de casos de estudio con ficha estructurada.
- Panel editorial con borradores, programación, publicación y archivo.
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

El blog queda en `http://localhost:3000`, el portafolio en `/work` y el panel en
`http://localhost:3000/admin/login`.

## Despliegue

La guía completa está en [Instalación y despliegue](docs/setup.md#despliegue). En resumen, para
Vercel:

- Framework Next.js, Node.js 24.x y directorio raíz `./`.
- `APP_ENV=production`, `SITE_URL`, `MONGODB_URI`, `MONGODB_DB=epsilon_prod`, `ADMIN_EMAIL` y
  `ADMIN_PASSWORD` en el scope Production.
- Ejecutar `npm run db:seed` una vez contra `epsilon_prod`.
- Verificar `/api/health`, `/work` y entrar a `/admin/metrics`.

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
- 216 pruebas unitarias y 112 de integración en verde, estas últimas contra bases aisladas
  `epsilon_test_*`.
- Build de producción correcto con `/work` y `/preview/[token]` en el árbol de rutas.
- 49 pruebas de navegador en verde, incluida accesibilidad con axe sobre el portafolio y el caso.
- JS de primera carga del detalle: 143.6 KB gzip.
- Lighthouse: rendimiento 97–100, LCP mediano de 843 ms en `/`, 1413 ms en `/blog`, 1512 ms en el
  detalle de entrada, 1388 ms en `/work` y 723 ms en el detalle del caso; TBT de 50/44/0/0/0 ms con
  la agregación optimista; CLS 0.0002. Los quince informes cumplen los presupuestos.
- `npm audit --omit=dev`: 0 vulnerabilidades.

Las pruebas de integración se omiten si no hay `MONGODB_TEST_URI` configurada. En local, Lighthouse
se ejecutó con el shell headless de Playwright; el ejecutable completo de Chrome añadió ruido de TBT
en este equipo sin cambiar el JavaScript servido.

## Limitaciones conocidas

- No hay correo transaccional ni recuperación de contraseña por correo. Si se olvida la contraseña,
  la cuenta administradora debe actualizar el hash en la base o pedir una cuenta nueva.
- Las métricas describen contenido y comunidad, no audiencia: no hay visitas ni páginas vistas.
- La semilla crea cinco entradas de ejemplo; se pueden borrar desde el panel.
- Los enlaces de vista previa se muestran en claro una sola vez; si se pierden, hay que revocarlos y
  crear otros.
- Las pruebas de integración requieren `MONGODB_TEST_URI` apuntando a una base aislada; sin ella se
  omiten.

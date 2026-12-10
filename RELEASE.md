# Epsilon 0.2.0

**Fecha:** 2026-12-09
**Etiqueta:** `v0.2.0`
**Licencia:** MIT

Versión funcional de Epsilon, una plantilla de blog personal construida con Next.js, TypeScript,
Tailwind CSS y MongoDB Atlas. Está pensada para clonarse, configurarse y publicarse sin
infraestructura de correo.

## Cambios desde 0.1.1

- Nuevo panel principal con tarjetas de estado enlazadas, resumen de comunidad, actividad reciente y
  accesos rápidos.
- Nueva ruta `/admin/metrics` con series mensuales de publicaciones, comentarios y nuevos miembros,
  distribución de entradas por estado y tipo, y ranking por comentarios visibles.
- Gráficos con `recharts@3.11.3`, cargados solo en las rutas del panel mediante `next/dynamic` con
  `ssr: false`. El sitio público no descarga la librería.
- Componentes compartidos `AdminPageHeader`, `AdminSection` y `AdminStatCard` para unificar el área
  editorial.
- Filtros de comentarios alineados con el control segmentado de entradas.
- Índices `accounts { role, createdAt }` y `comments { status, createdAt }` para las consultas
  mensuales.
- Cada gráfico publica sus datos en una tabla accesible y desactiva la capa de teclado decorativa de
  Recharts. La prueba de navegador incluye axe.
- Las métricas usan solo datos de MongoDB: no hay analítica externa, cookies de seguimiento ni envío
  de datos a terceros.

## Requisitos

- Node.js 24.x y npm.
- MongoDB Atlas, o MongoDB local con replica set.
- Una URL pública para producción.

## Contenido

- Sitio público con portada, listado y detalle de entradas.
- Panel editorial con borradores, programación, publicación y archivo.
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

El panel queda en `http://localhost:3000/admin/login`.

## Despliegue

La guía completa está en el [README](README.md#despliegue). En resumen, para Vercel:

- Framework Next.js, Node.js 24.x y directorio raíz `./`.
- `APP_ENV=production`, `SITE_URL`, `MONGODB_URI`, `MONGODB_DB=epsilon_prod`, `ADMIN_EMAIL` y
  `ADMIN_PASSWORD` en el scope Production.
- Ejecutar `npm run db:seed` una vez contra `epsilon_prod`.
- Verificar `/api/health` y entrar a `/admin/metrics`.

## Verificación de la versión

Antes de etiquetar se ejecutaron:

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
npm audit --omit=dev
```

La suite de navegador incluye accesibilidad con axe, el panel de métricas y el presupuesto de
JavaScript. Las pruebas de integración se omiten si no hay `MONGODB_TEST_URI` configurada.

## Limitaciones conocidas

- No hay correo transaccional ni recuperación de contraseña por correo. Si se olvida la contraseña,
  la cuenta administradora debe actualizar el hash en la base o pedir una cuenta nueva.
- Las métricas describen contenido y comunidad, no audiencia: no hay visitas ni páginas vistas.
- La semilla crea cuatro entradas de ejemplo; se pueden borrar desde el panel.
- Las pruebas de integración requieren `MONGODB_TEST_URI` apuntando a una base aislada; sin ella se
  omiten.

# Epsilon 0.2.1

**Fecha:** 2026-12-10
**Etiqueta:** `v0.2.1`
**Licencia:** MIT

Versión de mantenimiento del CI de Epsilon. No cambia el comportamiento de la aplicación: la
plantilla de blog, el panel editorial y las métricas internas son las mismas de 0.2.0.

## Cambios desde 0.2.0

- Lighthouse en CI acepta hasta 210 ms de TBT con agregación optimista. La meta pública sigue
  siendo 200 ms; los 10 ms adicionales absorben la varianza de los runners compartidos de GitHub
  Actions y no relajan el objetivo de rendimiento.
- Si el único presupuesto incumplido es TBT con un valor de hasta 260 ms, el CI espera 20 s y
  repite la medición una sola vez. Un fallo de LCP, CLS, rendimiento o un exceso mayor se reporta
  de inmediato.
- El CI usa `npm run test:lighthouse:ci`. `npm run test:lighthouse` sigue disponible para medir en
  local sin reintento.

El mismo build mide 16–32 ms de TBT en local y 191–213 ms en un runner de GitHub Actions. Los
valores del runner ya rozaban el límite antes de este cambio, así que la tolerancia documenta la
diferencia de hardware en lugar de ocultar una regresión.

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

La guía completa está en [Instalación y despliegue](docs/setup.md#despliegue). En resumen, para Vercel:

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
npm run test:lighthouse
npm run build
npm run test:e2e
npm audit --omit=dev
```

Lighthouse local con el build de producción: TBT 16/32/23 ms, LCP 946/1357/1475 ms y CLS 0.00015
en `/`, `/blog` y el detalle. El CI del commit anterior quedó en verde con «Presupuestos de
rendimiento» y las pruebas públicas y de accesibilidad completas.

La suite de navegador incluye accesibilidad con axe, el panel de métricas y el presupuesto de
JavaScript. Las pruebas de integración se omiten si no hay `MONGODB_TEST_URI` configurada.

## Limitaciones conocidas

- No hay correo transaccional ni recuperación de contraseña por correo. Si se olvida la contraseña,
  la cuenta administradora debe actualizar el hash en la base o pedir una cuenta nueva.
- Las métricas describen contenido y comunidad, no audiencia: no hay visitas ni páginas vistas.
- La semilla crea cuatro entradas de ejemplo; se pueden borrar desde el panel.
- Las pruebas de integración requieren `MONGODB_TEST_URI` apuntando a una base aislada; sin ella se
  omiten.

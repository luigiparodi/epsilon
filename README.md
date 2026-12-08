# Epsilon

Blog personal sobre ingeniería de software y producto. Next.js con App Router, TypeScript,
Tailwind CSS y MongoDB Atlas.

## Requisitos

- Node.js 24 o superior
- Una base de datos en MongoDB Atlas

## Puesta en marcha

```bash
npm install
cp .env.example .env
```

Completá `.env` con la cadena de conexión de Atlas y las credenciales iniciales del
administrador. El archivo `.env` no se versiona.

```bash
npm run db:check   # verifica la conexión sin imprimir credenciales
npm run db:seed    # crea el administrador y cuatro entradas de ejemplo
npm run dev        # http://localhost:3000
```

## Scripts

| Script | Qué hace |
| :--- | :--- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm start` | Sirve el build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sin emitir |
| `npm test` | Pruebas con Vitest |
| `npm run test:e2e` | Playwright y axe contra un build de producción en el puerto 3100 |
| `npm run test:lighthouse` | Lighthouse CI con presupuestos de rendimiento |
| `npm run db:check` | Verifica la conexión con MongoDB |
| `npm run db:seed` | Carga la semilla idempotente |

Las pruebas de integración solo se ejecutan si `MONGODB_TEST_URI` apunta a una base aislada;
en caso contrario se omiten.

`npm run test:lighthouse` necesita un build previo y la base sembrada. Usa Chrome instalado o la
ruta indicada en `CHROME_PATH`; audita `/`, `/blog` y el detalle de la entrada de bienvenida.

## Operación

El [runbook](docs/runbook.md) describe el despliegue, la reversión, el tratamiento de una migración
fallida y la rotación de credenciales. `/api/health` devuelve la versión y el commit del despliegue
activo.

## Estructura

El código, las carpetas y las rutas usan inglés. Los textos visibles para las
personas siguen en español.

```
src/app/                       Rutas y layouts (App Router)
  admin/
    (auth)/login/              Acceso público; el grupo no añade segmento de URL
    (protected)/               Exige administrador; sin sesión responde 404
      change-password/         Cambio obligatorio de la contraseña inicial
      (dashboard)/             Panel editorial en /admin
  register/                    Registro de miembros y confirmación
  blog/                        Listado y detalle público
  api/session/                 Estado de sesión para la navegación
src/components/                UI compartida y componentes de presentación
src/db/                        Cliente de MongoDB, colecciones, índices y semilla
src/modules/                   Dominio: autenticación y contenido
src/lib/                       Entorno y utilidades compartidas
tests/                         Pruebas unitarias, de integración y de navegador
```

Los grupos de rutas `(auth)`, `(protected)` y `(dashboard)` no cambian la URL:
organizan layouts y permisos. Toda ruta interna nueva va bajo `admin/(protected)`;
solo las que deben seguir accesibles antes de cambiar la contraseña quedan fuera
de `(dashboard)`. La lógica de dominio vive en `src/modules` y las rutas solo
orquestan.

## Variables de entorno

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `MONGODB_URI` | Sí | Cadena de conexión de MongoDB Atlas |
| `MONGODB_DB` | No | Nombre de la base; por defecto `epsilon_dev` |
| `ADMIN_EMAIL` | Para la semilla | Correo de la cuenta administradora |
| `ADMIN_PASSWORD` | Para la semilla | Contraseña inicial; en producción exige 12 caracteres |
| `SITE_URL` | No | URL pública del sitio |
| `SITE_TIMEZONE` | No | Zona horaria; por defecto `UTC` |
| `APP_VERSION` | No | Versión que expone `/api/health`; por defecto la de `package.json` |
| `MONGODB_TEST_URI` | No | Base aislada para pruebas de integración |
| `RESEND_API_KEY` | En producción | Clave de Resend para el correo de verificación |
| `EMAIL_FROM` | En producción | Remitente verificado; debe configurarse junto con la clave |
| `TURNSTILE_SITE_KEY` | No | Clave pública de Cloudflare Turnstile; configurar ambas o ninguna |
| `TURNSTILE_SECRET_KEY` | No | Clave secreta de Turnstile; sin claves se usan honeypot y límites |
| `SENTRY_DSN` | No | Sin DSN, Sentry queda desactivado y no envía nada |
| `SENTRY_ENVIRONMENT` | No | Entorno del evento; por defecto `APP_ENV` |
| `SENTRY_RELEASE` | No | Release explícito; si falta se usa el SHA de Vercel o GitHub |
| `SENTRY_AUTH_TOKEN` | No | Solo en el build: activa la subida de mapas de fuente |

## Previews y producción

- `APP_ENV=production` es el único valor que permite indexar el sitio. Preview,
  test y desarrollo añaden `X-Robots-Tag: noindex, nofollow` y `robots.txt`
  bloquea todo el sitio.
- `/api/health` responde `200` con versión y commit cuando Atlas contesta un
  `ping` en menos de dos segundos, y `503` cuando no. La comprobación no crea
  índices ni ejecuta trabajo de inicialización.
- En Vercel, activa **Deployment Protection** para los previews. El código no
  sustituye esa configuración: evita que un preview público exponga el login.
- Producción exige `MONGODB_URI`, una `ADMIN_PASSWORD` de al menos 12
  caracteres y el par `RESEND_API_KEY`/`EMAIL_FROM`. Un arranque sin esas
  variables falla de forma explícita. Sin proveedor de correo en desarrollo, el
  enlace de verificación se imprime en la consola del servidor.
- La suite de navegador recrea una base terminada en `_e2e`; nunca reutiliza la
  base de desarrollo.

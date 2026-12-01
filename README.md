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
| `npm run test:e2e` | Playwright y axe contra un build de producciA3n en el puerto 3100 |
| `npm run db:check` | Verifica la conexión con MongoDB |
| `npm run db:seed` | Carga la semilla idempotente |

Las pruebas de integración solo se ejecutan si `MONGODB_TEST_URI` apunta a una base aislada;
en caso contrario se omiten.

## Estructura

```
src/app/          Rutas y layouts (App Router)
src/db/           Cliente de MongoDB, colecciones, índices y semilla
src/modules/      Dominio: contenido, autenticación, entradas
src/lib/          Entorno y utilidades compartidas
tests/            Pruebas unitarias, de integración y de navegador
```

## Variables de entorno

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `MONGODB_URI` | Sí | Cadena de conexión de MongoDB Atlas |
| `MONGODB_DB` | No | Nombre de la base; por defecto `epsilon_dev` |
| `ADMIN_EMAIL` | Para la semilla | Correo de la cuenta administradora |
| `ADMIN_PASSWORD` | Para la semilla | Contraseña inicial; en producción exige 12 caracteres |
| `SITE_URL` | No | URL pública del sitio |
| `SITE_TIMEZONE` | No | Zona horaria; por defecto `UTC` |
| `MONGODB_TEST_URI` | No | Base aislada para pruebas de integración |

## Previews y producción

- `APP_ENV=production` es el único valor que permite indexar el sitio. Preview,
  test y desarrollo añaden `X-Robots-Tag: noindex, nofollow` y `robots.txt`
  bloquea todo el sitio.
- En Vercel, activa **Deployment Protection** para los previews. El código no
  sustituye esa configuración: evita que un preview público exponga el login.
- Producción exige `MONGODB_URI` y una `ADMIN_PASSWORD` de al menos 12
  caracteres. Un arranque con la contraseña de prueba falla de forma explícita.
- La suite de navegador recrea una base terminada en `_e2e`; nunca reutiliza la
  base de desarrollo.

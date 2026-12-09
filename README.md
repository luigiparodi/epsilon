# Epsilon

Blog personal sobre ingeniería de software y producto. Next.js con App Router, TypeScript,
Tailwind CSS y MongoDB Atlas.

## Requisitos

- Node.js 24 o superior
- Una base de datos en MongoDB Atlas

## Configuración

### Local

```bash
npm install
cp .env.example .env   # completar MONGODB_URI, MONGODB_DB y credenciales del admin
npm run db:check       # verifica la conexión sin imprimir credenciales
npm run db:seed        # crea el administrador y cuatro entradas de ejemplo
npm run dev            # http://localhost:3000
```

`.env` no se versiona. Sin Resend configurado, los enlaces de verificación, recuperación y cambio
de correo se imprimen en la consola del servidor.

### MongoDB Atlas

1. Crear el clúster y un usuario con rol `readWrite` solo sobre la base de la app.
2. Permitir el acceso desde Vercel en *Network Access*. Las IPs de salida son dinámicas: usar
   `0.0.0.0/0` o peering.
3. Usar una base por entorno: `epsilon_dev`, `epsilon_preview` y `epsilon_prod`.

No hay que crear colecciones ni índices a mano: `ensureIndexes` los crea en el primer acceso.

### Resend

Obligatorio en producción.

1. Verificar el dominio de envío con los registros DNS que entrega Resend (SPF y DKIM; DMARC
   recomendable).
2. Crear un API key con permiso de envío.
3. Definir `RESEND_API_KEY` y `EMAIL_FROM`, con un remitente del dominio verificado.

`onboarding@resend.dev` solo sirve para pruebas contra tu propio correo. Si falta una de las dos
variables en producción, el arranque falla.

### Variables

Cargar la tabla de [Variables de entorno](#variables-de-entorno) en Vercel por entorno (Production,
Preview y Development). `APP_ENV=production` solo en producción y `SITE_URL` con la URL pública real.

### Semilla

```bash
npm run db:seed
```

Crea el administrador y cuatro entradas de ejemplo (una publicada). Es idempotente por correo y
slug. Cambiar `ADMIN_PASSWORD` después no rota la contraseña ya creada: para eso se usa la
recuperación de acceso.

### Opcionales

- **Turnstile:** crear el widget con el hostname de producción y cargar `TURNSTILE_SITE_KEY` y
  `TURNSTILE_SECRET_KEY` juntas.
- **Sentry:** cargar `SENTRY_DSN`; para mapas de fuente, también `SENTRY_ORG`, `SENTRY_PROJECT` y
  `SENTRY_AUTH_TOKEN`.
- **Respaldos:** activar los snapshots programados de Atlas.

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

## Cuentas de miembro

Los miembros entran desde el modal de acceso o desde `/account`. El registro no abre sesión: envía
un enlace de verificación y la persona inicia sesión después, de modo que la respuesta no revela si
el correo ya tenía una cuenta. Hasta verificar el correo se puede entrar y editar el perfil, pero no
comentar.

| Flujo | Ruta | Notas |
| :--- | :--- | :--- |
| Recuperar acceso | `/forgot-password` → `/reset-password` | La solicitud responde igual exista o no la cuenta; el enlace caduca en 60 min y cierra las sesiones anteriores |
| Cambiar correo | `/account/email` → `/email-change` | Pide la contraseña actual; el cambio se aplica al confirmar la dirección nueva y avisa a la anterior |
| Cerrar sesiones | `/account/security` | Lista las sesiones activas; permite cerrar las demás o todas |
| Eliminar cuenta | `/account/delete` | Inmediata e irreversible: contraseña actual, frase `ELIMINAR` y anonimización de comentarios |
| Confirmar verificación | `/verify-email` | Enlace de 24 h; solo cuentas con correo verificado pueden comentar |

La baja usa una transacción de MongoDB: comentarios anonimizados como «Comentario eliminado»,
sesiones y tokens borrados, y la cuenta reducida a un tombstone sin datos personales. El correo
queda libre para un registro nuevo. La cuenta administradora no puede eliminarse por esta vía.

Los enlaces de recuperación y cambio de correo solo se consumen al enviar el formulario, no al
abrirlos, para que un escáner de correo no queme el token. Sin `RESEND_API_KEY`/`EMAIL_FROM`, fuera
de producción el contenido se imprime en la consola del servidor.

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
  account/                     Cuenta, correo, seguridad y baja
  forgot-password/             Solicitud de recuperación
  reset-password/              Nueva contraseña con token
  email-change/                Confirmación del correo nuevo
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
| `APP_ENV` | No | `production` habilita la indexación; el resto deja `noindex` |
| `MONGODB_URI` | Sí | Cadena de conexión de MongoDB Atlas |
| `MONGODB_DB` | No | Nombre de la base; por defecto `epsilon_dev` |
| `ADMIN_EMAIL` | Para la semilla | Correo de la cuenta administradora |
| `ADMIN_PASSWORD` | Para la semilla | Contraseña inicial; en producción exige 12 caracteres |
| `SITE_URL` | No | URL pública del sitio |
| `SITE_TIMEZONE` | No | Zona horaria; por defecto `UTC` |
| `APP_VERSION` | No | Versión que expone `/api/health`; por defecto la de `package.json` |
| `MONGODB_TEST_URI` | No | Base aislada para pruebas de integración |
| `RESEND_API_KEY` | En producción | Clave de Resend para los correos transaccionales |
| `EMAIL_FROM` | En producción | Remitente verificado; debe configurarse junto con la clave |
| `TURNSTILE_SITE_KEY` | No | Clave pública de Cloudflare Turnstile; configurar ambas o ninguna |
| `TURNSTILE_SECRET_KEY` | No | Clave secreta de Turnstile; sin claves se usan honeypot y límites |
| `SENTRY_DSN` | No | Sin DSN, Sentry queda desactivado y no envía nada |
| `SENTRY_ENVIRONMENT` | No | Entorno del evento; por defecto `APP_ENV` |
| `SENTRY_RELEASE` | No | Release explícito; si falta se usa el SHA de Vercel o GitHub |
| `SENTRY_ORG` / `SENTRY_PROJECT` | No | Solo en el build: proyecto al que se suben los mapas de fuente |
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
- La suite de navegador recrea una base terminada en `_e2e`; nunca reutiliza la
  base de desarrollo.

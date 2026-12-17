# Instalación, configuración y despliegue

Guía operativa de Epsilon. Para entender las decisiones de diseño, empieza por
[Arquitectura](architecture.md). Para los límites de rendimiento y accesibilidad, consulta
[Calidad y presupuestos](quality.md).

## Requisitos

- Node.js **24.x** y npm.
- MongoDB Atlas. Para desarrollo local también sirve un MongoDB con replica set; la baja de cuenta
  usa transacciones.

## Inicio rápido en tu máquina

```bash
git clone https://github.com/luigiparodi/epsilon.git
cd epsilon
npm install
```

Copia el archivo de ejemplo y complétalo:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Mínimo necesario en `.env`:

```env
APP_ENV=development
SITE_URL=http://localhost:3000
SITE_TIMEZONE=America/Lima
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority&appName=epsilon
MONGODB_DB=epsilon_dev
ADMIN_EMAIL=tu-correo@dominio.com
ADMIN_PASSWORD=una-clave-local
```

Después:

```bash
npm run db:check   # comprueba la conexión sin imprimir credenciales
npm run db:seed    # crea el administrador y ocho entradas de ejemplo
npm run dev        # http://localhost:3000
```

El panel está en `http://localhost:3000/admin/login`. El blog público queda en `/` y el portafolio
en `/work`.

`.env` no se versiona. Las variables de proceso tienen prioridad sobre el archivo `.env`.

## MongoDB Atlas

1. Crea un clúster (el plan gratuito sirve para empezar).
2. En **Database Access**, crea un usuario con rol `readWrite` limitado a la base de la app.
3. En **Network Access**, permite las IP desde las que te conectas. Para Vercel las IPs de salida
   son dinámicas: usa `0.0.0.0/0` o peering si necesitas restringir.
4. Copia la cadena de conexión y revisa que la contraseña esté URL-encoded si contiene
   `@`, `:`, `/`, `?`, `#`, `%` o `&`.
5. Usa una base por entorno: por ejemplo `epsilon_dev`, `epsilon_preview` y `epsilon_prod`.

No crees colecciones ni índices a mano: `ensureIndexes` los crea en el primer acceso.

## Variables de entorno

| Variable                        | Obligatoria                     | Ejemplo                                     | Descripción                                                                            |
| :------------------------------ | :------------------------------ | :------------------------------------------ | :------------------------------------------------------------------------------------- |
| `APP_ENV`                       | Recomendada                     | `production`                                | `production` habilita la indexación; `development`, `test` y `preview` dejan `noindex` |
| `SITE_URL`                      | Recomendada                     | `https://epsilon.example.com`               | URL pública; se usa en metadatos, sitemap y robots                                     |
| `SITE_TIMEZONE`                 | No                              | `America/Lima`                              | Zona horaria de las fechas; por defecto `UTC`                                          |
| `MONGODB_URI`                   | Sí                              | `mongodb+srv://...`                         | Cadena de conexión de Atlas                                                            |
| `MONGODB_DB`                    | Recomendada                     | `epsilon_prod`                              | Nombre de la base; por defecto `epsilon_dev`                                           |
| `ADMIN_EMAIL`                   | Para la semilla                 | `tu-correo@dominio.com`                     | Correo de la cuenta administradora                                                     |
| `ADMIN_PASSWORD`                | Para la semilla y en producción | `una-clave-de-12-o-mas`                     | Contraseña inicial; en producción el arranque exige 12 caracteres                      |
| `APP_VERSION`                   | No                              | `0.4.0`                                     | Versión que expone `/api/health`; por defecto la de `package.json`                     |
| `MONGODB_TEST_URI`              | No                              | `mongodb://127.0.0.1:27017/?replicaSet=rs0` | Base aislada para pruebas de integración                                               |
| `TURNSTILE_SITE_KEY`            | No                              | —                                           | Clave pública de Cloudflare Turnstile; configurar ambas o ninguna                      |
| `TURNSTILE_SECRET_KEY`          | No                              | —                                           | Clave secreta de Turnstile; sin claves se usan honeypot y límites                      |
| `SENTRY_DSN`                    | No                              | —                                           | Sin DSN, Sentry queda desactivado                                                      |
| `SENTRY_ENVIRONMENT`            | No                              | `production`                                | Entorno del evento; por defecto `APP_ENV`                                              |
| `SENTRY_RELEASE`                | No                              | —                                           | Release explícito; si falta se usa el SHA de Vercel o GitHub                           |
| `SENTRY_ORG` / `SENTRY_PROJECT` | No                              | —                                           | Solo build: proyecto al que se suben los mapas de fuente                               |
| `SENTRY_AUTH_TOKEN`             | No                              | —                                           | Solo build: activa la subida de mapas de fuente                                        |

Notas:

- `MONGODB_DB` tiene un valor por defecto (`epsilon_dev`). En producción debes definirlo de forma
  explícita para no escribir en la base equivocada.
- `ADMIN_PASSWORD` solo se usa al sembrar, pero en producción la validación de entorno exige que
  exista. Cambiarla después en el servidor no rota la contraseña de la cuenta ya creada.
- `SITE_URL` y `APP_ENV` se usan durante el build de las páginas estáticas: si los cambias, vuelve a
  desplegar.
- `APP_ENV` acepta `development`, `test`, `preview` y `production`. Se normalizan espacios,
  comillas y mayúsculas.

## Semilla

```bash
npm run db:seed
```

Crea la cuenta administradora y ocho entradas de ejemplo (cinco publicadas: un artículo, un caso
de estudio y una serie de tres partes; además una programada, un borrador y una archivada). Es
idempotente por correo y slug: se puede ejecutar varias veces sin duplicar datos.

- Si la contraseña tiene menos de 12 caracteres, la cuenta se marca para cambiarla al entrar.
- Si ya existe una cuenta con `ADMIN_EMAIL`, la semilla no la modifica. En particular, no convierte
  en administradora una cuenta de miembro creada antes.
- Para producción, ejecútala contra `epsilon_prod` (ver [Despliegue](#despliegue)).

Si no quieres las entradas de ejemplo en producción, bórralas desde el panel después de entrar.

## Mantenimiento de la búsqueda

```bash
npm run db:backfill
```

Asegura los índices declarados en `src/db/indexes.ts` y reconstruye el texto de búsqueda de todas
las entradas desde sus bloques canónicos. Es idempotente y no modifica títulos, metadatos ni
contenido; una segunda ejecución seguida informa cero entradas actualizadas.

## Comandos

| Comando                   | Qué hace                                                         |
| :------------------------ | :--------------------------------------------------------------- |
| `npm run dev`             | Servidor de desarrollo                                           |
| `npm run build`           | Build de producción                                              |
| `npm start`               | Sirve el build                                                   |
| `npm run lint`            | ESLint                                                           |
| `npm run typecheck`       | TypeScript sin emitir                                            |
| `npm test`                | Pruebas unitarias y de integración con Vitest                    |
| `npm run test:e2e`        | Playwright y axe contra un build de producción en el puerto 3100 |
| `npm run test:lighthouse` | Lighthouse CI con presupuestos de rendimiento                    |
| `npm run db:check`        | Comprueba la conexión con MongoDB                                |
| `npm run db:seed`         | Carga la semilla idempotente                                     |
| `npm run db:backfill`     | Asegura índices y reconstruye el texto de búsqueda               |

Las pruebas de integración solo se ejecutan si `MONGODB_TEST_URI` apunta a una base aislada. En caso
contrario se omiten.

Para las pruebas de navegador:

```bash
npx playwright install chromium
npm run test:e2e
```

`test:e2e` recrea una base terminada en `_e2e`, ejecuta el build y arranca el servidor en el puerto 3100. Usa `MONGODB_URI` de `.env` para conectarse.

`npm run test:lighthouse` necesita un build previo y la base sembrada. Usa Chrome instalado o la
ruta indicada en `CHROME_PATH`; audita `/`, `/blog`, `/work`, el detalle de la entrada de bienvenida
y el del caso de estudio.

## Despliegue

### Vercel (recomendado)

1. Importa el repositorio en Vercel.
2. Usa el framework **Next.js**, directorio raíz `./` y **Node.js 24.x**.
3. Carga las variables en **Settings → Environment Variables**, con el scope correcto:

| Scope       | `APP_ENV`     | `MONGODB_DB`      |
| :---------- | :------------ | :---------------- |
| Production  | `production`  | `epsilon_prod`    |
| Preview     | `preview`     | `epsilon_preview` |
| Development | `development` | `epsilon_dev`     |

Además, en Production:

```env
SITE_URL=https://tu-dominio.com
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority&appName=epsilon
ADMIN_EMAIL=tu-correo@dominio.com
ADMIN_PASSWORD=una-clave-de-12-o-mas
```

4. Siembra la base de producción una sola vez, desde tu máquina:

```bash
APP_ENV=production \
MONGODB_URI='mongodb+srv://...' \
MONGODB_DB=epsilon_prod \
ADMIN_EMAIL='tu-correo@dominio.com' \
ADMIN_PASSWORD='una-clave-de-12-o-mas' \
npm run db:seed
```

En PowerShell:

```powershell
$env:APP_ENV='production'
$env:MONGODB_URI='mongodb+srv://...'
$env:MONGODB_DB='epsilon_prod'
$env:ADMIN_EMAIL='tu-correo@dominio.com'
$env:ADMIN_PASSWORD='una-clave-de-12-o-mas'
npm run db:seed
Remove-Item Env:APP_ENV, Env:MONGODB_URI, Env:MONGODB_DB, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
```

5. Despliega. Verifica `https://tu-dominio.com/api/health`: debe responder `status: "ok"`.
6. Entra a `/admin/login` con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

Recomendaciones:

- Activa **Deployment Protection** solo para Preview; producción debe quedar pública.
- Elige en **Functions → Region** la región más cercana a tu clúster de Atlas.
- Agrega el dominio y actualiza `SITE_URL` antes del deploy definitivo.
- No configures `MONGODB_TEST_URI` en Vercel.

### Servidor propio (VPS)

Necesitas Node.js 24.x, acceso a MongoDB y un proxy inverso con HTTPS (Nginx, Caddy o similar).

```bash
git clone https://github.com/luigiparodi/epsilon.git
cd epsilon
npm ci
cp .env.example .env
# completar .env con APP_ENV=production, SITE_URL, MONGODB_URI, MONGODB_DB y ADMIN_*
npm run db:check
npm run db:seed
npm run build
npm start
```

`npm start` sirve la app en el puerto 3000. Para mantenerla viva, usa systemd, PM2 o el gestor de
procesos de tu servidor. Ejemplo mínimo con systemd:

```ini
[Unit]
Description=Epsilon
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/epsilon
EnvironmentFile=/var/www/epsilon/.env
ExecStart=/usr/bin/npm start
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

Con Caddy, el proxy puede quedar así:

```caddyfile
epsilon.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

Ten en cuenta:

- `APP_ENV=production` y `SITE_URL` deben estar definidos **antes** de `npm run build`.
- El servidor necesita salida hacia Atlas.
- No copies `.env` al repositorio ni a imágenes públicas.
- Si cambias variables usadas en el build, repite `npm run build` y reinicia el proceso.
- `/api/health` sirve para monitoreo externo; devuelve `503` si Atlas no responde.

## Primer acceso y puesta en marcha

1. Entra a `/admin/login` con las credenciales de la semilla.
2. Revisa o elimina las ocho entradas de ejemplo.
3. Cambia la contraseña desde `/account/security`.
4. Publica tu primera entrada desde `/admin`.
5. Comparte un borrador con un enlace de vista previa si necesitas revisión externa.
6. Comparte el sitio: el registro está abierto y cualquier cuenta con sesión puede comentar.

## Seguridad operativa

- Nunca versiones `.env` ni pegues credenciales en issues, capturas o logs.
- Usa una base y un usuario de MongoDB por entorno.
- En producción, `ADMIN_PASSWORD` debe tener 12 caracteres o más.
- Si usas `0.0.0.0/0` en Atlas, protege las credenciales y rota la contraseña si se filtran.
- Activa Deployment Protection en previews para no exponer el login.
- No hay recuperación de contraseña por correo. Guarda la contraseña del administrador en un gestor
  de secretos.
- El [runbook](runbook.md) describe despliegue, reversión, migración fallida y rotación de
  credenciales.

## Problemas comunes

| Síntoma                                                         | Causa y solución                                                                                                                                          |
| :-------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Configuración de entorno inválida: APP_ENV`                    | El valor no es `development`, `test`, `preview` o `production`. Revisa espacios, comillas y mayúsculas; el código los normaliza, pero `prod` no es válido |
| `Configuración de entorno inválida: MONGODB_URI`                | Falta la cadena o `APP_ENV=production` sin conexión. Cárgala en el entorno                                                                                |
| `La contraseña de producción debe tener al menos 12 caracteres` | Cambia `ADMIN_PASSWORD` o usa `APP_ENV` distinto en local                                                                                                 |
| El login del administrador falla                                | La semilla no se ejecutó contra la base correcta. Revisa `MONGODB_DB` y la colección `accounts` en Atlas                                                  |
| «Ese correo ya está registrado»                                 | Ya existe una cuenta con ese correo. Usa **Entrar**, no **Crear cuenta**                                                                                  |
| La semilla crea datos en la base equivocada                     | `MONGODB_DB` no está definido y se usa `epsilon_dev`. Defínelo explícitamente                                                                             |
| El sitio aparece con `noindex`                                  | `APP_ENV` no es `production` o el deploy se hizo sin esa variable                                                                                         |
| Los cambios en `SITE_URL` no aparecen                           | Vuelve a desplegar: se usa en el build de páginas estáticas                                                                                               |

## Versionado y releases

El proyecto usa [Versionado Semántico](https://semver.org/lang/es/):

- **MAJOR**: cambios incompatibles en configuración, datos o API.
- **MINOR**: funcionalidad nueva compatible.
- **PATCH**: correcciones compatibles.

La versión vive en `package.json`, el historial en [CHANGELOG.md](../CHANGELOG.md) y las notas de la
versión actual en [RELEASE.md](../RELEASE.md). La versión inicial fue **0.1.0**; la actual es
**0.4.0**.

Para publicar una versión nueva:

1. Actualiza `version` en `package.json`:

   ```bash
   npm version patch --no-git-tag-version   # o minor / major
   ```

2. Mueve las entradas de `[Unreleased]` a la nueva versión en `CHANGELOG.md`, con la fecha.
3. Haz commit y push a `main`.
4. Crea y sube la etiqueta:

   ```bash
   git tag -a v0.4.0 -m "v0.4.0"
   git push origin v0.4.0
   ```

Vercel despliega los cambios de `main`; la etiqueta sirve como referencia reproducible del release.
`/api/health` y Sentry usan el SHA del despliegue, y puedes fijar `APP_VERSION` si quieres exponer la
versión semántica.

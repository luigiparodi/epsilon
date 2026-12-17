# Arquitectura

Epsilon es un blog personal con portafolio de casos de estudio, panel editorial, cuentas de
miembro, comentarios y descubrimiento —etiquetas, series, relacionados y búsqueda en el servidor—.
La arquitectura está pensada para que el sitio público sea rápido y para que el dominio pueda
crecer —cursos, acceso por entitlement— sin reescribir la autenticación ni el renderizado de
contenido.

![Vista general de la arquitectura](screenshots/architecture.svg)

## Principios

| Principio                      | Cómo se aplica                                                                                                                                                               |
| :----------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Server-first**               | Las rutas públicas se renderizan en el servidor. Leer una entrada no requiere JavaScript de cliente; solo la interacción (sesión, comentarios, acceso) usa islas de cliente. |
| **Dominio aislado**            | La lógica vive en `src/modules`; las rutas de `src/app` solo orquestan, validan la entrada y eligen qué renderizar.                                                          |
| **Contenido canónico**         | El cuerpo se guarda como bloques JSON con `schemaVersion`. El HTML es un artefacto derivado y reconstruible.                                                                 |
| **Autorización en los datos**  | Los permisos se evalúan en el servidor, en la consulta o en el dominio. Ocultar un botón no es una regla de acceso.                                                          |
| **Presupuesto, no deseo**      | LCP, CLS, TBT, peso de JavaScript y accesibilidad tienen límites verificados en CI. Ver [Calidad](quality.md).                                                               |
| **Una sola fuente de índices** | `src/db/indexes.ts` declara todos los índices; `ensureIndexes` los crea en el primer acceso. No se crean a mano.                                                             |

## Capas

```text
Navegador
  HTML renderizado + islas de cliente
        │
        ▼
Next.js · App Router
  Server Components · Server Actions · route groups · proxy
        │
        ▼
src/modules
  auth · content · comments · metrics
  Zod, reglas de negocio y repositorios
        │
        ▼
MongoDB Atlas
  accounts · sessions · posts · slugs · comments
  loginAttempts · rateLimits · accountEvents · previewTokens
```

- **Borde:** `src/proxy.ts` asigna un identificador de petición y registra cada solicitud.
  `next.config.ts` desactiva `X-Powered-By`, incrusta el CSS global para evitar una ida y vuelta
  bloqueante y aplica las cabeceras de seguridad.
- **Aplicación:** los _route groups_ `(site)`, `(auth)`, `(protected)` y `(dashboard)` organizan
  layouts y permisos sin añadir segmentos a la URL.
- **Dominio:** cada módulo expone funciones con nombre de intención (`getHomepagePosts`,
  `createComment`, `deleteAccount`) y mantiene las consultas a MongoDB dentro de repositorios.
- **Datos:** la conexión se reutiliza por proceso y los índices se garantizan una sola vez.

## Rutas

| Ruta                                                         | Grupo                           | Acceso                                                       |
| :----------------------------------------------------------- | :------------------------------ | :----------------------------------------------------------- |
| `/`                                                          | `(site)`                        | Público                                                      |
| `/blog`, `/blog/[slug]`                                      | `(site)`                        | Público; artículos y análisis; slugs históricos redirigen con `308` |
| `/work`, `/work/[slug]`                                      | `(site)`                        | Público; portafolio de casos de estudio; slugs históricos redirigen con `308` |
| `/tags/[slug]`                                               | `(site)`                        | Público; entradas visibles con la etiqueta; `404` si no hay                  |
| `/series/[slug]`                                             | `(site)`                        | Público; partes visibles en orden; `404` si no hay                           |
| `/search?q=...`                                              | `(site)`                        | Público; resultados visibles, `noindex`, fuera del sitemap                   |
| `/preview/[token]`                                           | `(site)`                        | Enlace privado con token vigente; `noindex`, sin caché ni comentarios |
| `/about`                                                     | `(site)`                        | Público                                                      |
| `/register`                                                  | `(site)`                        | Público                                                      |
| `/account`, `/account/security`, `/account/delete`           | `(site)`                        | Miembro con sesión                                           |
| `/admin/login`                                               | `admin/(auth)`                  | Público                                                      |
| `/admin`                                                     | `admin/(protected)/(dashboard)` | Administrador                                                |
| `/admin/posts`, `/admin/posts/new`, `/admin/posts/[id]/edit` | `admin/(protected)/(dashboard)` | Administrador                                                |
| `/admin/comments`                                            | `admin/(protected)/(dashboard)` | Administrador                                                |
| `/admin/metrics`                                             | `admin/(protected)/(dashboard)` | Administrador                                                |
| `/admin/change-password`                                     | `admin/(protected)`             | Administrador; obligatorio si la contraseña inicial es corta |
| `/api/session`                                               | `api`                           | Estado de sesión para la navegación                          |
| `/api/health`                                                | `api`                           | Público; versión, commit y estado de la base                 |

Toda ruta interna nueva vive bajo `admin/(protected)`. Solo las que deben seguir accesibles antes
de cambiar la contraseña quedan fuera de `(dashboard)`.

## Dominio

| Módulo                 | Responsabilidad                                                                        |
| :--------------------- | :------------------------------------------------------------------------------------- |
| `src/modules/auth`     | Registro, acceso, sesiones, contraseñas, guardas de rol y baja de cuenta.              |
| `src/modules/content`  | Consultas de entradas visibles, portafolio, detalle, sitemap, caché, previews y reglas de publicación. |
| `src/modules/comments` | Creación, edición, borrado propio, respuestas de un nivel, moderación y antispam.      |
| `src/modules/metrics`  | Agregaciones para el panel: publicaciones, comentarios, miembros, estados y actividad. |

## Datos

| Colección       | Contenido                                                               |
| :-------------- | :---------------------------------------------------------------------- |
| `accounts`      | Cuenta, rol (`admin` o `member`), estado, hash Argon2id y preferencias. |
| `sessions`      | Hash del token, cuenta, expiración y revocación. TTL por `expiresAt`.   |
| `posts`         | Entrada, tipo, estado, bloques JSON, portada, slug actual, destacado, ficha de caso de estudio, etiquetas, serie y texto de búsqueda. |
| `slugs`         | Historial de slugs por entrada para redirecciones `308`.                |
| `comments`      | Comentario, autor, entrada, padre, profundidad y estado de moderación.  |
| `previewTokens` | Hash del token de vista previa, entrada, creador, expiración y revocación. TTL por `expiresAt`. |
| `loginAttempts` | Conteo de fallos por cuenta y origen; TTL por ventana.                  |
| `rateLimits`    | Límites de frecuencia por clave; TTL por ventana.                       |
| `accountEvents` | Auditoría sin datos personales.                                         |

Reglas relevantes de los índices:

- Un correo activo es único (`partialFilterExpression` sobre `emailKey`).
- Solo puede existir **un administrador**: índice único parcial sobre `role: 'admin'`.
- `sessions`, `loginAttempts`, `rateLimits` y `previewTokens` se limpian solos con índices TTL.
- El hash del token de vista previa es único; el panel muestra hasta cinco enlaces vigentes por
  entrada y omite los vencidos o revocados.
- Las consultas públicas de entradas usan `status + publishedAt`; las de comentarios usan
  `postId + depth + status + createdAt`.
- `posts_series_slug_order` es un índice único parcial sobre `series.slug + series.order` para las
  entradas que pertenecen a una serie; un orden repetido devuelve `series_order_taken`.
- `posts_tags_slug_publishedAt` sirve los archivos de etiqueta y la taxonomía visible.
- `posts_search_text` indexa `title`, `excerpt` y `searchText` con pesos 10/5/1, idioma `none` y
  sensibilidad a diacríticos desactivada; `searchText` es un derivado reconstruible de los bloques.

La baja de cuenta usa una transacción: anonimiza los comentarios, borra las sesiones y deja la
cuenta como tombstone sin datos personales. El correo queda libre para un registro nuevo.

## Contenido y publicación

- Estados: `draft`, `scheduled`, `published` y `archived`.
- Una entrada es visible si está publicada, o si está programada y su fecha ya pasó. `archived`
  nunca es visible.
- `/blog` muestra solo `article` y `deep_dive`; `/work` muestra solo `case_study`. La ruta canónica
  se decide en `publicPath` y es la única fuente para enlaces, metadatos, JSON-LD y sitemap.
- Un caso de estudio exige rol, año y al menos una tecnología para publicarse o programarse. La
  ficha admite además hasta tres resultados y cuatro enlaces `http`/`https`.
- `/blog/[slug]` y `/work/[slug]` redirigen con `308` cuando el slug es histórico o cuando el tipo
  no corresponde a esa sección.
- La portada muestra una entrada destacada; si no hay ninguna marcada, cae en la última publicada
  para que el hero no quede vacío. Puede ser de cualquier tipo visible.
- Las consultas públicas pasan por `unstable_cache` con etiqueta de contenido y `revalidate = 60`.
  Las acciones editoriales invalidan la etiqueta al publicar, editar o archivar.
- El sitemap y los metadatos se generan desde el mismo repositorio que el resto del contenido.
- El detalle reconstruye los bloques según `contentSchemaVersion`; ningún renderer es dueño del
  formato.

## Descubrimiento

- **Etiquetas.** Cada entrada guarda hasta ocho etiquetas `{ slug, label }`. El dominio normaliza
  la etiqueta, colapsa espacios, descarta duplicados por slug y reutiliza la etiqueta canónica si
  ya existe. El panel ofrece sugerencias de las etiquetas usadas. Una etiqueta solo tiene página
  pública si alguna entrada visible la usa.
- **Series.** Una entrada pertenece como máximo a una serie con un número de parte entero positivo
  único. `/series/[slug]` lista solo las partes visibles en orden consecutivo y el detalle muestra
  anterior/siguiente dentro de la serie; los huecos de borradores o programadas no se revelan.
- **Contenido relacionado.** Se calcula en el servidor con una puntuación pura (+3 por serie
  compartida, +2 por etiqueta compartida y +1 por el mismo tipo) y desempata por fecha descendente.
  Completa hasta tres entradas visibles del mismo tipo si faltan coincidencias; excluye la
  entrada actual y nunca incluye borradores, archivadas ni programadas futuras.
- **Búsqueda.** `/search` valida la consulta, usa `$text` sobre `posts_search_text` y devuelve
  solo entradas visibles ordenadas por relevancia y fecha. La página es dinámica, declara
  `noindex`, no tiene canónica y queda fuera del sitemap; la cabecera envía el formulario por GET
  sin isla de cliente.
- **Reconstrucción.** `searchText` se recalcula en cada escritura; `npm run db:backfill` asegura
  los índices y lo reconstruye para entradas existentes sin tocar el contenido.
- **Sitemap y revalidación.** El sitemap incluye etiquetas y series con contenido visible; toda
  escritura editorial invalida también `/tags/[slug]`, `/series/[slug]` y el sitemap.

## Vistas previas privadas

- Cada enlace usa 32 bytes aleatorios en base64url. En la base solo se guarda su SHA-256.
- Caducan a los siete días, se pueden revocar desde el panel y el TTL de `expiresAt` limpia los
  vencidos.
- `/preview/[token]` se renderiza siempre en el servidor, sin `unstable_cache`, con `noindex` y sin
  comentarios. No aparece en el sitemap ni en los listados públicos.
- El token se muestra en claro una sola vez, al crearlo. Perderlo obliga a revocarlo y crear otro.

## Autenticación y sesiones

- Contraseñas con **Argon2id**. Cuando la cuenta no existe o está inactiva se verifica contra un
  hash descartable para que el tiempo de respuesta no revele si el correo está dado de alta.
- El token de sesión son 32 bytes aleatorios en base64url. En la base solo se guarda su SHA-256.
- La cookie es `HttpOnly`, `SameSite=Lax`, `Secure` en producción y preview, y dura 30 días.
- El acceso limita a **5 fallos por cuenta y por origen cada 15 minutos**. El origen se guarda
  hasheado.
- Cambiar la contraseña revoca las demás sesiones y renueva la actual.
- La cuenta administradora no puede eliminarse por autoservicio.
- No hay correo transaccional: no se envía verificación, recuperación ni cambio de correo.

## Comentarios

- Solo cuentan con sesión abierta; no hay comentarios anónimos ni de invitados. Los casos de
  estudio conservan comentarios; las vistas previas privadas no los muestran.
- Respuestas de un solo nivel. Cada persona puede editar y eliminar sus propios comentarios; el
  administrador modera desde el panel.
- Límites: **10 comentarios por cuenta y 30 por origen cada 10 minutos**, con honeypot y
  Cloudflare Turnstile opcional. Sin claves de Turnstile se usan honeypot y límites.
- Al eliminar una cuenta, sus comentarios se conservan anonimizados como «Comentario eliminado».

## Métricas

`/admin/metrics` calcula en el servidor la serie de doce meses, la distribución por estado y tipo
y las entradas con más conversación. No hay analítica externa, cookies de seguimiento ni envío de
datos a terceros. Recharts se carga solo en las rutas del panel, con `next/dynamic` y `ssr: false`;
el sitio público nunca descarga esa librería.

## Seguridad operativa

- Cabeceras: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin` y `noindex` fuera de producción.
- Una base y un usuario de MongoDB por entorno.
- Los tokens de sesión y de vista previa se guardan hasheados; nunca aparecen en logs, sitemap ni
  metadatos públicos.
- `.env` no se versiona; las credenciales no van a issues, capturas ni logs.
- En producción, `ADMIN_PASSWORD` exige 12 caracteres o más.
- Sentry es opcional y solo se activa con `SENTRY_DSN`; los mapas de fuente se suben solo si hay
  `SENTRY_AUTH_TOKEN`.
- El [runbook](runbook.md) cubre despliegue, reversión, migración fallida y rotación de
  credenciales.

## Cómo se construyó

El proyecto se desarrolló como un ejercicio de ingeniería asistida por IA, con revisión humana en
cada decisión:

1. **Constitución y decisiones.** Reglas verificables sobre contenido, rendimiento, SEO,
   accesibilidad y autorización; cada decisión de producto queda registrada con su motivo.
2. **Spec antes que código.** Cada funcionalidad tiene `spec.md` (qué y por qué), `plan.md` (cómo)
   y `tasks.md` (unidades verificables). Una tarea sin spec no se ejecuta.
3. **Ejecución con agentes.** Los agentes implementan por unidades pequeñas, con el contexto del
   repositorio y las reglas del proyecto; el autor revisa, corrige y decide.
4. **Verificación automática.** ESLint, TypeScript, Vitest, Playwright con axe, Lighthouse CI y
   `npm audit` cierran el ciclo. El CI es la fuente de verdad, no la inspección visual.

La documentación de trabajo vive fuera del repositorio público; aquí quedan la aplicación y los
documentos necesarios para operarla.

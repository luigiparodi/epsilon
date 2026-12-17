# Runbook operativo — Epsilon

**Alcance:** despliegue, reversión y migración fallida de la aplicación.
**Estado:** inicial (T075). Los respaldos y la restauración se completan en T089–T091.
**Última revisión:** 2026-12-05.

Los valores de conexión y credenciales nunca se copian en este documento, en tickets ni en
mensajes. Se consultan en el panel del proveedor.

## 1. Entornos

| Entorno | Rama o disparador | Base de datos | Indexación |
| :--- | :--- | :--- | :--- |
| Local | `npm run dev` | `epsilon_dev` en Atlas de no producción | No |
| Preview | Pull request | `epsilon_preview` en Atlas de no producción | No; protección de despliegue obligatoria |
| Producción | Push a `main` con CI en verde | `epsilon_prod` en Atlas de producción | Sí |

Producción usa un clúster o, como mínimo, una base y un usuario separados del resto. Nunca se
reutiliza la credencial de preview en producción.

## 2. Antes de desplegar

1. `main` está limpio y sincronizado; el CI del commit está en verde.
2. Las variables de entorno del entorno destino están completas:
   `APP_ENV`, `SITE_URL`, `SITE_TIMEZONE`, `MONGODB_URI`, `MONGODB_DB`, `ADMIN_EMAIL`,
   `ADMIN_PASSWORD`, y las opcionales `APP_VERSION`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT`,
   `SENTRY_RELEASE`, `SENTRY_AUTH_TOKEN`.
3. `APP_ENV=production` solo en producción. Cualquier otro valor mantiene `noindex`.
4. La contraseña del administrador no es la de prueba y tiene al menos 12 caracteres.
5. Para previews, **Deployment Protection** está activa antes de compartir la URL.

## 3. Despliegue normal

1. Abrir el pull request y esperar el preview.
2. Verificar en el preview:
   - `/api/health` responde `200` con `database: "up"`.
   - `/robots.txt` bloquea todo y la respuesta lleva `X-Robots-Tag: noindex, nofollow`.
   - El login exige la contraseña correcta y no revela si la cuenta existe.
3. Fusionar a `main` solo con el CI en verde.
4. El despliegue de producción se identifica por el SHA del commit. Confirmarlo en
   `/api/health` (`commit`) y en el historial del proveedor.
5. Comprobar después del despliegue:
   - `/api/health` responde `200` y `version`/`commit` son los esperados.
   - `/` y `/blog` cargan la portada y las entradas publicadas.
   - Sentry recibe eventos con `release` igual al SHA y etiqueta `request_id` cuando hay errores.
   - Los logs muestran `request.completed` en JSON con ruta y duración.

### Migración de índices

Hoy no hay runner de migraciones: `ensureIndexes` se ejecuta al abrir la base y `createIndex` es
idempotente. Un cambio de índices se despliega con el código y se aplica en el primer acceso a la
base. Si esa inicialización falla, `/api/health` puede seguir en `200` porque el ping no crea
índices; revisar los logs del primer acceso a una ruta que use `getDb()`.

Para aplicar los índices y reconstruir el texto de búsqueda de contenido existente sin esperar al
tráfico, ejecutar contra la base del entorno:

```bash
npm run db:backfill
```

Es idempotente, no modifica el contenido y una segunda ejecución informa cero actualizaciones.

Cuando exista un cambio destructivo o no idempotente, la migración va en un job separado **antes**
del despliegue (T085). Hasta entonces, cualquier cambio así se considera bloqueante y no se
despliega junto con el build.

## 4. Reversión

La reversión es inmediata y no requiere volver a construir.

1. Abrir el historial de despliegues del proveedor.
2. Elegir el despliegue anterior estable y promoverlo o revertir a él.
3. Confirmar que `/api/health` devuelve el `commit` anterior.
4. Verificar portada, listado, detalle y login.
5. Revisar Sentry: el `release` de los eventos nuevos debe ser el del despliegue restaurado.
6. Registrar el ejercicio en la tabla de la sección 7.

**Datos:** las migraciones actuales son aditivas e idempotentes, así que volver al código anterior
no exige revertir la base. Si el incidente implicó una escritura destructiva, no se improvisa una
reversión de datos: se restaura el respaldo verificado (T089–T090) en una base aislada y se
compara antes de promover.

## 5. Migración fallida

Síntomas posibles: error de conexión, índice que no se crea, tiempo de espera agotado.

1. No volver a ejecutar el despliegue en bucle.
2. Revisar `/api/health`: `503` indica base inaccesible; `200` con errores en rutas indica un fallo
   posterior al ping.
3. Revisar los logs JSON y el evento de Sentry con el mismo `request_id`.
4. Si el fallo lo introdujo el último despliegue, revertir (sección 4).
5. Si el problema está en Atlas (límites, usuario, red), corregir el acceso desde el panel y volver
   a comprobar la salud.
6. Si la migración dejó datos en un estado intermedio, detener las escrituras, restaurar el
   respaldo en una base aislada y validar conteos antes de promover.
7. Dejar registro con hora, commit, causa y acciones.

## 6. Rotación de credenciales

1. Crear la credencial nueva en el proveedor con el mínimo permiso.
2. Actualizarla en el entorno correspondiente y redesplegar.
3. Verificar `/api/health` y un inicio de sesión.
4. Revocar la credencial anterior.
5. Si se filtró una contraseña de administrador, cambiarla desde el panel y revocar las sesiones.

Nunca se imprime la URI ni la contraseña en la terminal, en logs o en capturas.

## 7. Registro de ejercicios

| Fecha | Ejercicio | Commit de origen | Commit restaurado | Resultado | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Pendiente | Reversión (T088) | — | — | — | Se completa al existir producción. |
| Pendiente | Restauración (T090) | — | — | — | Requiere el respaldo de T089. |

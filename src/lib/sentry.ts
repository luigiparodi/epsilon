import type { ErrorEvent } from '@sentry/nextjs';

const REDACTED = '[Filtered]';

/**
 * Claves que nunca deben salir del servidor. Se aplican a cabeceras, `extra`,
 * `contexts` y migas de pan para cubrir también estructuras anidadas.
 */
const SENSITIVE_KEY = /(cookie|authorization|password|secret|token|session|email)/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return REDACTED;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1));
  }

  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};

    for (const [key, item] of Object.entries(value)) {
      clean[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1);
    }

    return clean;
  }

  return value;
}

/**
 * Limpia un evento antes de enviarlo a Sentry: fuera cookies, cabeceras
 * sensibles, query string, correo, IP y nombre de usuario. El resto del
 * contexto se conserva para poder diagnosticar el error.
 */
export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  const clean: ErrorEvent = { ...event };

  if (clean.request) {
    clean.request = { ...clean.request };
    delete clean.request.cookies;
    delete clean.request.query_string;

    if (clean.request.headers) {
      clean.request.headers = Object.fromEntries(
        Object.entries(clean.request.headers).filter(([key]) => !SENSITIVE_KEY.test(key)),
      );
    }

    if (clean.request.data !== undefined) {
      clean.request.data = redact(clean.request.data);
    }
  }

  if (clean.user) {
    clean.user = { ...clean.user };
    delete clean.user.email;
    delete clean.user.ip_address;
    delete clean.user.username;
  }

  if (clean.extra) {
    clean.extra = redact(clean.extra) as ErrorEvent['extra'];
  }

  if (clean.contexts) {
    clean.contexts = redact(clean.contexts) as ErrorEvent['contexts'];
  }

  if (clean.breadcrumbs) {
    clean.breadcrumbs = redact(clean.breadcrumbs) as ErrorEvent['breadcrumbs'];
  }

  return clean;
}

/** `release` = SHA del commit, con preferencia por un valor explícito. */
export function getSentryRelease(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  for (const candidate of [env.SENTRY_RELEASE, env.VERCEL_GIT_COMMIT_SHA, env.GITHUB_SHA]) {
    const value = candidate?.trim();

    if (value) {
      return value;
    }
  }

  return undefined;
}

/**
 * Opciones comunes para los runtimes de servidor y edge. Sin DSN el SDK queda
 * desactivado, así que desarrollo, pruebas y CI no envían nada.
 */
export function getSentryOptions(env: Record<string, string | undefined> = process.env) {
  const dsn = env.SENTRY_DSN?.trim();

  return {
    dsn: dsn || undefined,
    enabled: Boolean(dsn),
    release: getSentryRelease(env),
    environment: env.SENTRY_ENVIRONMENT?.trim() || env.APP_ENV || env.NODE_ENV,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: (event: ErrorEvent) => scrubSentryEvent(event),
  };
}

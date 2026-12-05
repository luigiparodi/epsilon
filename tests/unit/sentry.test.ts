import type { ErrorEvent } from '@sentry/nextjs';
import { describe, expect, it } from 'vitest';
import { getSentryOptions, getSentryRelease, scrubSentryEvent } from '@/lib/sentry';

const REDACTED = '[Filtered]';

describe('scrubSentryEvent', () => {
  it('elimina cookies, query string y datos personales', () => {
    const event = {
      message: 'fallo provocado',
      request: {
        url: 'https://epsilon.test/admin',
        cookies: { epsilon_session: 'secreto' },
        headers: {
          cookie: 'epsilon_session=secreto',
          authorization: 'Bearer secreto',
          'x-request-id': 'peticion-12345678',
        },
        query_string: 'email=luigi%40example.com',
        data: { password: 'secreto', nota: 'visible' },
      },
      user: {
        id: 'cuenta-1',
        email: 'luigi@example.com',
        ip_address: '127.0.0.1',
        username: 'luigi',
      },
      extra: { anidado: { token: 'secreto', seguro: 'valor' } },
      contexts: { session: { id: 'secreto' }, app: { route: '/admin' } },
      breadcrumbs: [{ message: 'clic', data: { email: 'x@y.com', path: '/admin' } }],
    } as unknown as ErrorEvent;

    const clean = scrubSentryEvent(event);

    expect(clean.request?.cookies).toBeUndefined();
    expect(clean.request?.query_string).toBeUndefined();
    expect(clean.request?.headers).toEqual({ 'x-request-id': 'peticion-12345678' });
    expect(clean.request?.data).toEqual({ password: REDACTED, nota: 'visible' });
    expect(clean.user).toEqual({ id: 'cuenta-1' });
    expect(clean.extra).toEqual({ anidado: { token: REDACTED, seguro: 'valor' } });
    expect(clean.contexts).toEqual({ session: REDACTED, app: { route: '/admin' } });
    expect(clean.breadcrumbs).toEqual([
      { message: 'clic', data: { email: REDACTED, path: '/admin' } },
    ]);
  });

  it('conserva el mensaje y la ruta para poder diagnosticar', () => {
    const clean = scrubSentryEvent({
      message: 'Error de prueba',
      request: { url: 'https://epsilon.test/blog' },
    } as unknown as ErrorEvent);

    expect(clean.message).toBe('Error de prueba');
    expect(clean.request?.url).toBe('https://epsilon.test/blog');
  });

  it('no modifica el evento original', () => {
    const event = {
      request: { cookies: { epsilon_session: 'secreto' } },
      user: { email: 'luigi@example.com' },
    } as unknown as ErrorEvent;

    scrubSentryEvent(event);

    expect(event.request?.cookies).toEqual({ epsilon_session: 'secreto' });
    expect(event.user?.email).toBe('luigi@example.com');
  });
});

describe('getSentryRelease', () => {
  it('prioriza SENTRY_RELEASE y recorta espacios', () => {
    expect(
      getSentryRelease({
        SENTRY_RELEASE: ' release-local ',
        VERCEL_GIT_COMMIT_SHA: 'vercel',
        GITHUB_SHA: 'github',
      }),
    ).toBe('release-local');
  });

  it('usa el SHA de Vercel y luego el de GitHub', () => {
    expect(getSentryRelease({ VERCEL_GIT_COMMIT_SHA: 'vercel' })).toBe('vercel');
    expect(getSentryRelease({ GITHUB_SHA: 'github' })).toBe('github');
    expect(getSentryRelease({})).toBeUndefined();
  });
});

describe('getSentryOptions', () => {
  it('queda desactivado y sin PII cuando no hay DSN', () => {
    const options = getSentryOptions({ APP_ENV: 'test' });

    expect(options.enabled).toBe(false);
    expect(options.dsn).toBeUndefined();
    expect(options.environment).toBe('test');
    expect(options.sendDefaultPii).toBe(false);
    expect(options.tracesSampleRate).toBe(0);
  });

  it('activa el envío y adjunta release y entorno cuando hay DSN', () => {
    const options = getSentryOptions({
      SENTRY_DSN: 'https://clave@example.com/1',
      APP_ENV: 'preview',
      VERCEL_GIT_COMMIT_SHA: 'abc123',
    });

    expect(options.enabled).toBe(true);
    expect(options.dsn).toBe('https://clave@example.com/1');
    expect(options.release).toBe('abc123');
    expect(options.environment).toBe('preview');
  });

  it('limpia los eventos mediante beforeSend', () => {
    const options = getSentryOptions({ SENTRY_DSN: 'https://clave@example.com/1' });
    const clean = options.beforeSend({
      request: { cookies: { epsilon_session: 'secreto' } },
      user: { email: 'luigi@example.com' },
    } as unknown as ErrorEvent);

    expect(clean.request?.cookies).toBeUndefined();
    expect(clean.user?.email).toBeUndefined();
  });
});

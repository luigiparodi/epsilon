import { describe, expect, it } from 'vitest';
import {
  buildSessionCookieOptions,
  type AppEnvironment,
} from '@/modules/auth/cookie-options';

const expiresAt = new Date('2026-12-31T12:00:00.000Z');

describe('cookie de sesión', () => {
  it('es httpOnly, lax, de ruta raíz, prioridad alta y con expiración absoluta', () => {
    const options = buildSessionCookieOptions(expiresAt, 'development');

    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      priority: 'high',
      expires: expiresAt,
    });
  });

  it.each<[AppEnvironment, boolean]>([
    ['development', false],
    ['test', false],
    ['preview', true],
    ['production', true],
  ])('en %s marca secure=%s', (appEnv, secure) => {
    expect(buildSessionCookieOptions(expiresAt, appEnv).secure).toBe(secure);
  });
});

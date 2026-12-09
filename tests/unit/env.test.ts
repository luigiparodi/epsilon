import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/lib/env';

const base = { SITE_URL: 'https://epsilon.test' };

describe('parseEnv', () => {
  it('aplica valores por defecto en desarrollo', () => {
    const env = parseEnv({ ...base, APP_ENV: 'development' });

    expect(env.MONGODB_DB).toBe('epsilon_dev');
    expect(env.SITE_TIMEZONE).toBe('UTC');
    expect(env.ADMIN_EMAIL).toBeUndefined();
  });

  it('normaliza APP_ENV vacío, con espacios, comillas o mayúsculas', () => {
    expect(parseEnv({ ...base, APP_ENV: '' }).APP_ENV).toBe('development');
    expect(parseEnv({ ...base, APP_ENV: '   ' }).APP_ENV).toBe('development');
    expect(parseEnv({ ...base, APP_ENV: ' Preview ' }).APP_ENV).toBe('preview');
    expect(parseEnv({ ...base, APP_ENV: '"preview"' }).APP_ENV).toBe('preview');
  });

  it('normaliza cadenas vacías a undefined', () => {
    const env = parseEnv({
      ...base,
      APP_ENV: 'development',
      MONGODB_URI: '   ',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    });

    expect(env.MONGODB_URI).toBeUndefined();
    expect(env.ADMIN_EMAIL).toBeUndefined();
    expect(env.ADMIN_PASSWORD).toBeUndefined();
  });

  it('exige MONGODB_URI en producción', () => {
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'production',
        ADMIN_PASSWORD: 'una-clave-larga-y-fuerte',
      }),
    ).toThrow(/MONGODB_URI/);
  });

  it('rechaza en producción la contraseña de prueba', () => {
    // "dev-pass" es la credencial histórica de desarrollo: 8 caracteres.
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'production',
        MONGODB_URI: 'mongodb://example',
        ADMIN_PASSWORD: 'dev-pass',
      }),
    ).toThrow(/12 caracteres/);
  });

  it('exige ADMIN_PASSWORD en producción', () => {
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'production',
        MONGODB_URI: 'mongodb://example',
      }),
    ).toThrow(/ADMIN_PASSWORD/);
  });

  it('exige las dos claves de Turnstile o ninguna', () => {
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'development',
        TURNSTILE_SITE_KEY: 'site-key',
      }),
    ).toThrow(/TURNSTILE_SECRET_KEY/);
  });

  it('acepta una configuración de producción válida', () => {
    const env = parseEnv({
      ...base,
      APP_ENV: 'production',
      MONGODB_URI: 'mongodb://example',
      ADMIN_PASSWORD: 'una-clave-larga-y-fuerte',
    });

    expect(env.APP_ENV).toBe('production');
  });
});

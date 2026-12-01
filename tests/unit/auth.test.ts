import { describe, expect, it } from 'vitest';
import { MAX_LOGIN_ATTEMPTS, LOGIN_WINDOW_MS, windowStartFor } from '@/modules/auth/login';
import { hashPassword, verifyPassword } from '@/modules/auth/password';
import { isStrongPassword } from '@/modules/auth/policy';
import { createToken as createSessionToken, hashToken as hashSessionToken } from '@/modules/auth/tokens';

describe('política de contraseñas', () => {
  it('exige al menos 12 caracteres', () => {
    expect(isStrongPassword('12345678901')).toBe(false);
    expect(isStrongPassword('123456789012')).toBe(true);
  });

  it('verifica un hash Argon2id y rechaza la contraseña equivocada', async () => {
    const hash = await hashPassword('una-clave-larga-y-propia');

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(hash, 'una-clave-larga-y-propia')).toBe(true);
    expect(await verifyPassword(hash, 'otra-clave-larga')).toBe(false);
  });

  it('falla de forma segura cuando no hay hash', async () => {
    expect(await verifyPassword(undefined, 'cualquier-clave')).toBe(false);
  });
});

describe('ventana de intentos de acceso', () => {
  it('agrupa los intentos en bloques de 15 minutos', () => {
    const start = windowStartFor(new Date('2026-11-30T12:07:30.000Z'));

    expect(start.toISOString()).toBe('2026-11-30T12:00:00.000Z');
    expect(LOGIN_WINDOW_MS).toBe(15 * 60 * 1_000);
  });

  it('bloquea tras cinco fallos', () => {
    expect(MAX_LOGIN_ATTEMPTS).toBe(5);
  });
});

describe('tokens de sesión', () => {
  it('genera tokens largos y distintos entre sí', () => {
    const first = createSessionToken();
    const second = createSessionToken();

    expect(first).toHaveLength(43);
    expect(first).not.toBe(second);
  });

  it('guarda solo el hash SHA-256 del token', () => {
    const token = createSessionToken();

    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toContain(token);
  });
});

import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import {
  attemptKey,
  attemptLogin,
  MAX_LOGIN_ATTEMPTS,
  normalizeOrigin,
  requestOrigin,
} from '@/modules/auth/login';
import {
  createSession,
  findSessionByToken,
  LAST_USED_UPDATE_MS,
  revokeAllSessions,
  revokeSession,
} from '@/modules/auth/session';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');
const seedOptions = { adminEmail: 'admin@epsilon.test', adminPassword: 'dev-pass', now };
const origin = '203.0.113.10';

async function adminId(db: Db) {
  const admin = await db.collection('accounts').findOne({ role: 'admin' });

  if (!admin) {
    throw new Error('La semilla no creó el administrador.');
  }

  return admin._id;
}

function login(db: Db, email: string, password: string, ip = origin) {
  return attemptLogin(db, email, password, { now, origin: ip });
}

describeWithDatabase('autenticación', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await seedDatabase(db, seedOptions);
  });

  it('acepta las credenciales correctas sin distinguir mayúsculas en el correo', async () => {
    const result = await login(db, ' Admin@Epsilon.test ', 'dev-pass');

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.account.email).toBe('admin@epsilon.test');
    }
  });

  it('rechaza credenciales incorrectas con un motivo genérico', async () => {
    const wrongPassword = await login(db, 'admin@epsilon.test', 'incorrecta');
    const unknownEmail = await login(db, 'nadie@epsilon.test', 'dev-pass');

    expect(wrongPassword).toEqual({ ok: false, reason: 'invalid' });
    expect(unknownEmail).toEqual({ ok: false, reason: 'invalid' });
  });

  it('bloquea tras cinco fallos de la misma cuenta y origen', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      expect(await login(db, 'admin@epsilon.test', 'incorrecta')).toEqual({
        ok: false,
        reason: 'invalid',
      });
    }

    expect(await login(db, 'admin@epsilon.test', 'dev-pass')).toEqual({
      ok: false,
      reason: 'rate_limited',
    });
  });

  it('bloquea la cuenta aunque los fallos vengan de orígenes distintos', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      await login(db, 'admin@epsilon.test', 'incorrecta', `198.51.100.${attempt + 1}`);
    }

    expect(await login(db, 'admin@epsilon.test', 'dev-pass', '198.51.100.99')).toEqual({
      ok: false,
      reason: 'rate_limited',
    });
  });

  it('bloquea el origen aunque los fallos usen cuentas distintas', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      await login(db, `nadie${attempt}@epsilon.test`, 'incorrecta');
    }

    expect(await login(db, 'admin@epsilon.test', 'dev-pass')).toEqual({
      ok: false,
      reason: 'rate_limited',
    });
  });

  it('limpia los contadores de la cuenta y del origen al iniciar sesión', async () => {
    await login(db, 'admin@epsilon.test', 'incorrecta');
    await login(db, 'admin@epsilon.test', 'incorrecta');
    expect(await login(db, 'admin@epsilon.test', 'dev-pass')).toMatchObject({ ok: true });

    expect(await db.collection('loginAttempts').countDocuments()).toBe(0);
  });

  it('guarda solo hashes con TTL, sin correo ni IP en claro', async () => {
    await login(db, 'admin@epsilon.test', 'incorrecta');

    const attempts = await db.collection('loginAttempts').find().toArray();

    expect(attempts).toHaveLength(2);

    for (const attempt of attempts) {
      expect(attempt.key).toMatch(/^(account|origin):[0-9a-f]{64}$/);
      expect(attempt.key).not.toContain('admin@epsilon.test');
      expect(attempt.key).not.toContain(origin);
      expect(attempt.count).toBe(1);
      expect(attempt.expiresAt).toBeInstanceOf(Date);
      expect((attempt.expiresAt as Date).getTime()).toBeGreaterThan(now.getTime());
    }
  });

  it('normaliza el origen desde los encabezados del proxy', () => {
    const headers = new Headers({ 'x-forwarded-for': ' 203.0.113.7, 10.0.0.1' });

    expect(requestOrigin(headers)).toBe('203.0.113.7');
    expect(requestOrigin(new Headers())).toBe('local');
    expect(normalizeOrigin('  ')).toBe('local');
    expect(attemptKey('origin', origin)).toMatch(/^origin:[0-9a-f]{64}$/);
  });

  it('crea una sesión, la resuelve por token y la revoca', async () => {
    const accountId = await adminId(db);
    const session = await createSession(db, accountId, { now, userAgent: 'vitest' });

    const found = await findSessionByToken(db, session.token, now);
    expect(found?.account._id.toString()).toBe(accountId.toString());
    expect(found?.session.userAgent).toBe('vitest');

    await revokeSession(db, session.token);
    expect(await findSessionByToken(db, session.token, now)).toBeNull();
  });

  it('actualiza lastUsedAt como máximo cada cinco minutos', async () => {
    const accountId = await adminId(db);
    const session = await createSession(db, accountId, { now });

    const justBefore = new Date(now.getTime() + LAST_USED_UPDATE_MS - 1_000);
    expect((await findSessionByToken(db, session.token, justBefore))?.session.lastUsedAt).toEqual(now);

    const due = new Date(now.getTime() + LAST_USED_UPDATE_MS);
    expect((await findSessionByToken(db, session.token, due))?.session.lastUsedAt).toEqual(due);

    const stored = await db.collection('sessions').findOne({ tokenHash: { $exists: true } });
    expect(stored?.lastUsedAt).toEqual(due);
  });

  it('ignora sesiones expiradas y cuentas inactivas', async () => {
    const accountId = await adminId(db);
    const session = await createSession(db, accountId, { now });
    const afterExpiry = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1_000);

    expect(await findSessionByToken(db, session.token, afterExpiry)).toBeNull();
    expect(await findSessionByToken(db, 'token-inexistente', now)).toBeNull();

    const other = await createSession(db, accountId, { now });
    await db.collection('accounts').updateOne({ _id: accountId }, { $set: { status: 'suspended' } });
    expect(await findSessionByToken(db, other.token, now)).toBeNull();
  });

  it('revoca todas las sesiones de una cuenta', async () => {
    const accountId = await adminId(db);
    const first = await createSession(db, accountId, { now });
    const second = await createSession(db, accountId, { now });

    await revokeAllSessions(db, accountId);

    expect(await findSessionByToken(db, first.token, now)).toBeNull();
    expect(await findSessionByToken(db, second.token, now)).toBeNull();
  });
});

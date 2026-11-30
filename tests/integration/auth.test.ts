import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import { attemptLogin, MAX_LOGIN_ATTEMPTS } from '@/modules/auth/login';
import {
  createSession,
  findSessionByToken,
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

async function adminId(db: Db) {
  const admin = await db.collection('accounts').findOne({ role: 'admin' });

  if (!admin) {
    throw new Error('La semilla no creó el administrador.');
  }

  return admin._id;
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
    const result = await attemptLogin(db, ' Admin@Epsilon.test ', 'dev-pass', now);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.account.email).toBe('admin@epsilon.test');
    }
  });

  it('rechaza credenciales incorrectas con un motivo genérico', async () => {
    const wrongPassword = await attemptLogin(db, 'admin@epsilon.test', 'incorrecta', now);
    const unknownEmail = await attemptLogin(db, 'nadie@epsilon.test', 'dev-pass', now);

    expect(wrongPassword).toEqual({ ok: false, reason: 'invalid' });
    expect(unknownEmail).toEqual({ ok: false, reason: 'invalid' });
  });

  it('bloquea después de diez intentos fallidos en la misma ventana', async () => {
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt += 1) {
      expect(await attemptLogin(db, 'admin@epsilon.test', 'incorrecta', now)).toEqual({
        ok: false,
        reason: 'invalid',
      });
    }

    expect(await attemptLogin(db, 'admin@epsilon.test', 'dev-pass', now)).toEqual({
      ok: false,
      reason: 'rate_limited',
    });
  });

  it('limpia el contador al iniciar sesión correctamente', async () => {
    await attemptLogin(db, 'admin@epsilon.test', 'incorrecta', now);
    await attemptLogin(db, 'admin@epsilon.test', 'incorrecta', now);
    await attemptLogin(db, 'admin@epsilon.test', 'dev-pass', now);

    expect(await db.collection('loginAttempts').countDocuments()).toBe(0);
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

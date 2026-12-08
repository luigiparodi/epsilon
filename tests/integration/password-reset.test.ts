import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import { consumeAccountToken } from '@/modules/auth/account-tokens';
import { attemptKey, attemptLogin } from '@/modules/auth/login';
import { hashPassword, verifyPassword } from '@/modules/auth/password';
import {
  consumePasswordReset,
  issuePasswordResetToken,
} from '@/modules/auth/password-reset';
import { createSession } from '@/modules/auth/session';
import { hashToken } from '@/modules/auth/tokens';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-08T12:00:00.000Z');
const PASSWORD = 'clave-vieja-2026';

async function createAccount(db: Db, overrides: Record<string, unknown> = {}) {
  const _id = new ObjectId();
  await db.collection('accounts').insertOne({
    _id,
    email: 'ana@epsilon.test',
    emailKey: 'ana@epsilon.test',
    passwordHash: await hashPassword(PASSWORD),
    role: 'member',
    status: 'active',
    displayName: 'Ana',
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  return _id;
}

describeWithDatabase('recuperación de acceso', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await ensureIndexes(db);
  });

  it('cambia la contraseña, revoca sesiones y limpia intentos', async () => {
    const accountId = await createAccount(db);
    await createSession(db, accountId, { now });
    await createSession(db, accountId, { now });

    const loginAttempts = db.collection('loginAttempts');
    await loginAttempts.insertOne({
      _id: new ObjectId(),
      key: attemptKey('account', 'ana@epsilon.test'),
      windowStart: now,
      count: 3,
      expiresAt: new Date(now.getTime() + 60_000),
    });

    const token = await issuePasswordResetToken(db, accountId, now);
    const result = await consumePasswordReset(db, token, 'clave-nueva-2026', now);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(await verifyPassword(result.account.passwordHash, 'clave-nueva-2026')).toBe(true);
    expect(result.account.mustChangePassword).toBe(false);
    expect(await db.collection('sessions').countDocuments({ revokedAt: { $exists: true } })).toBe(2);
    expect(await loginAttempts.countDocuments()).toBe(0);
    expect(await db.collection('accountEvents').countDocuments({ type: 'password_reset_completed' })).toBe(1);

    const login = await attemptLogin(db, 'ana@epsilon.test', 'clave-nueva-2026', { now });
    expect(login.ok).toBe(true);
  });

  it('no reutiliza el enlace ni acepta uno caducado', async () => {
    const accountId = await createAccount(db);
    const token = await issuePasswordResetToken(db, accountId, now);

    expect((await consumePasswordReset(db, token, 'clave-nueva-2026', now)).ok).toBe(true);
    expect(await consumePasswordReset(db, token, 'otra-clave-nueva', now)).toEqual({
      ok: false,
      reason: 'used',
    });

    const other = await issuePasswordResetToken(db, accountId, now);
    await db
      .collection('accountTokens')
      .updateOne(
        { tokenHash: hashToken(other) },
        { $set: { expiresAt: new Date(now.getTime() - 1) } },
      );

    expect(await consumePasswordReset(db, other, 'otra-clave-nueva', now)).toEqual({
      ok: false,
      reason: 'expired',
    });
  });

  it('invalida el enlace anterior al emitir uno nuevo', async () => {
    const accountId = await createAccount(db);
    const first = await issuePasswordResetToken(db, accountId, now);
    const second = await issuePasswordResetToken(
      db,
      accountId,
      new Date(now.getTime() + 1_000),
    );

    expect(await consumePasswordReset(db, first, 'clave-nueva-2026', now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect((await consumePasswordReset(db, second, 'clave-nueva-2026', now)).ok).toBe(true);
  });

  it('aísla los propósitos: un enlace de verificación no recupera el acceso', async () => {
    const accountId = await createAccount(db);
    const token = await issuePasswordResetToken(db, accountId, now);

    expect(await consumeAccountToken(db, token, 'email_verification', now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect((await consumePasswordReset(db, token, 'clave-nueva-2026', now)).ok).toBe(true);
  });

  it('rechaza la recuperación de una cuenta que ya no está activa', async () => {
    const accountId = await createAccount(db, { status: 'suspended' });
    const token = await issuePasswordResetToken(db, accountId, now);

    expect(await consumePasswordReset(db, token, 'clave-nueva-2026', now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

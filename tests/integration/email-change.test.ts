import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import {
  consumeEmailChange,
  findPendingEmailChange,
  issueEmailChangeToken,
} from '@/modules/auth/email-change';
import { hashPassword } from '@/modules/auth/password';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-08T12:30:00.000Z');

async function createAccount(db: Db, overrides: Record<string, unknown> = {}) {
  const _id = new ObjectId();
  await db.collection('accounts').insertOne({
    _id,
    email: 'ana@epsilon.test',
    emailKey: 'ana@epsilon.test',
    passwordHash: await hashPassword('clave-larga-2026'),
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

describeWithDatabase('cambio de correo', () => {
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

  it('conserva el correo anterior hasta confirmar y avisa al titular anterior', async () => {
    const accountId = await createAccount(db);
    const token = await issueEmailChangeToken(db, {
      accountId,
      email: 'nueva@epsilon.test',
      now,
    });

    const pending = await findPendingEmailChange(db, accountId, now);
    expect(pending?.email).toBe('nueva@epsilon.test');

    const before = await db.collection('accounts').findOne({ _id: accountId });
    expect(before?.email).toBe('ana@epsilon.test');

    const result = await consumeEmailChange(db, token, now);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.previousEmail).toBe('ana@epsilon.test');
    expect(result.account.email).toBe('nueva@epsilon.test');
    expect(result.account.emailKey).toBe('nueva@epsilon.test');
    expect(result.account.emailVerifiedAt).toEqual(now);
    expect(
      await db.collection('accountEvents').countDocuments({ type: 'email_change_completed' }),
    ).toBe(1);
  });

  it('rechaza un correo que otra cuenta ya usa y no toca la dirección actual', async () => {
    const accountId = await createAccount(db);
    await createAccount(db, {
      email: 'ocupada@epsilon.test',
      emailKey: 'ocupada@epsilon.test',
    });

    const token = await issueEmailChangeToken(db, {
      accountId,
      email: 'ocupada@epsilon.test',
      now,
    });

    expect(await consumeEmailChange(db, token, now)).toEqual({ ok: false, reason: 'taken' });
    expect((await db.collection('accounts').findOne({ _id: accountId }))?.email).toBe(
      'ana@epsilon.test',
    );
  });

  it('no reutiliza el enlace y reemplaza el anterior al pedir uno nuevo', async () => {
    const accountId = await createAccount(db);
    const first = await issueEmailChangeToken(db, {
      accountId,
      email: 'primera@epsilon.test',
      now,
    });
    const second = await issueEmailChangeToken(db, {
      accountId,
      email: 'segunda@epsilon.test',
      now,
    });

    expect(await consumeEmailChange(db, first, now)).toEqual({ ok: false, reason: 'invalid' });
    expect((await findPendingEmailChange(db, accountId, now))?.email).toBe('segunda@epsilon.test');
    expect((await consumeEmailChange(db, second, now)).ok).toBe(true);
    expect(await consumeEmailChange(db, second, now)).toEqual({ ok: false, reason: 'used' });
  });

  it('rechaza un enlace caducado', async () => {
    const accountId = await createAccount(db);
    const token = await issueEmailChangeToken(db, {
      accountId,
      email: 'nueva@epsilon.test',
      now,
    });

    expect(await consumeEmailChange(db, token, new Date(now.getTime() + 61 * 60 * 1_000))).toEqual({
      ok: false,
      reason: 'expired',
    });
  });
});

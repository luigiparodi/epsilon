import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import { hashToken } from '@/modules/auth/tokens';
import {
  consumeEmailVerificationToken,
  issueEmailVerificationToken,
} from '@/modules/auth/verification';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-06T12:00:00.000Z');

async function createAccount(db: Db) {
  const _id = new ObjectId();
  await db.collection('accounts').insertOne({
    _id,
    email: 'ana@epsilon.test',
    emailKey: 'ana@epsilon.test',
    passwordHash: 'hash',
    role: 'member',
    status: 'active',
    displayName: 'Ana',
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
  });
  return _id;
}

describeWithDatabase('verificación de correo', () => {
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

  it('marca el correo una sola vez y no reutiliza el enlace', async () => {
    const accountId = await createAccount(db);
    const token = await issueEmailVerificationToken(db, accountId, now);

    const first = await consumeEmailVerificationToken(db, token, now);
    expect(first.ok).toBe(true);

    if (!first.ok) {
      return;
    }

    expect(first.account.emailVerifiedAt).toEqual(now);
    expect(await consumeEmailVerificationToken(db, token, now)).toEqual({
      ok: false,
      reason: 'used',
    });
  });

  it('rechaza un enlace caducado', async () => {
    const accountId = await createAccount(db);
    const token = await issueEmailVerificationToken(db, accountId, now);
    await db
      .collection('accountTokens')
      .updateOne(
        { tokenHash: hashToken(token) },
        { $set: { expiresAt: new Date(now.getTime() - 1_000) } },
      );

    expect(await consumeEmailVerificationToken(db, token, now)).toEqual({
      ok: false,
      reason: 'expired',
    });
  });

  it('invalida el enlace anterior al pedir uno nuevo', async () => {
    const accountId = await createAccount(db);
    const first = await issueEmailVerificationToken(db, accountId, now);
    const second = await issueEmailVerificationToken(
      db,
      accountId,
      new Date(now.getTime() + 1_000),
    );

    expect(await consumeEmailVerificationToken(db, first, now)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect((await consumeEmailVerificationToken(db, second, now)).ok).toBe(true);
  });
});

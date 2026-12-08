import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import { deleteMemberAccount } from '@/modules/auth/delete-account';
import { attemptKey } from '@/modules/auth/login';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-08T14:00:00.000Z');

async function createAccount(db: Db, overrides: Record<string, unknown> = {}) {
  const _id = new ObjectId();
  await db.collection('accounts').insertOne({
    _id,
    email: 'ana@epsilon.test',
    emailKey: 'ana@epsilon.test',
    passwordHash: 'hash',
    role: 'member',
    status: 'active',
    displayName: 'Ana',
    bio: 'Biografía privada',
    emailVerifiedAt: now,
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  return _id;
}

describeWithDatabase('eliminación de cuenta', () => {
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

  it('anonimiza comentarios, elimina rastros y libera el correo', async () => {
    const accountId = await createAccount(db);
    const otherId = await createAccount(db, {
      email: 'otra@epsilon.test',
      emailKey: 'otra@epsilon.test',
    });
    const postId = new ObjectId();

    const rootId = new ObjectId();
    await db.collection('comments').insertMany([
      {
        _id: rootId,
        postId,
        authorId: accountId,
        depth: 0,
        body: 'Comentario propio',
        status: 'visible',
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: new ObjectId(),
        postId,
        authorId: otherId,
        parentId: rootId,
        depth: 1,
        body: 'Respuesta de otra persona',
        status: 'visible',
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.collection('sessions').insertMany([
      {
        _id: new ObjectId(),
        accountId,
        tokenHash: 'hash-1',
        expiresAt: new Date(now.getTime() + 1_000_000),
        createdAt: now,
        lastUsedAt: now,
      },
      {
        _id: new ObjectId(),
        accountId,
        tokenHash: 'hash-2',
        expiresAt: new Date(now.getTime() + 1_000_000),
        createdAt: now,
        lastUsedAt: now,
      },
    ]);
    await db.collection('accountTokens').insertOne({
      _id: new ObjectId(),
      accountId,
      purpose: 'email_verification',
      tokenHash: 'token-hash',
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    await db.collection('loginAttempts').insertOne({
      _id: new ObjectId(),
      key: attemptKey('account', 'ana@epsilon.test'),
      windowStart: now,
      count: 2,
      expiresAt: new Date(now.getTime() + 60_000),
    });

    expect(await deleteMemberAccount(db, accountId, now)).toEqual({ ok: true });

    const account = await db.collection('accounts').findOne({ _id: accountId });
    expect(account?.status).toBe('deleted');
    expect(account?.displayName).toBe('Miembro');
    expect(account?.deletedAt).toEqual(now);
    for (const field of [
      'email',
      'emailKey',
      'passwordHash',
      'bio',
      'emailVerifiedAt',
      'avatarUrl',
    ]) {
      expect(account, field).not.toHaveProperty(field);
    }

    const anonymized = await db.collection('comments').findOne({ _id: rootId });
    expect(anonymized?.body).toBe('');
    expect(anonymized?.status).toBe('deleted');
    expect(anonymized?.deletedAt).toEqual(now);

    const reply = await db.collection('comments').findOne({ authorId: otherId });
    expect(reply?.body).toBe('Respuesta de otra persona');
    expect(reply?.status).toBe('visible');

    expect(await db.collection('sessions').countDocuments({ accountId })).toBe(0);
    expect(await db.collection('accountTokens').countDocuments({ accountId })).toBe(0);
    expect(await db.collection('loginAttempts').countDocuments()).toBe(0);

    const event = await db.collection('accountEvents').findOne({ type: 'account_deleted' });
    expect(event).not.toBeNull();
    expect(Object.keys(event ?? {}).sort()).toEqual(['_id', 'accountId', 'createdAt', 'type']);

    const reused = await createAccount(db, {
      email: 'ana@epsilon.test',
      emailKey: 'ana@epsilon.test',
    });
    expect(reused).not.toBeNull();
  });

  it('no elimina la cuenta administradora', async () => {
    const accountId = await createAccount(db, {
      email: 'admin@epsilon.test',
      emailKey: 'admin@epsilon.test',
      role: 'admin',
    });

    expect(await deleteMemberAccount(db, accountId, now)).toEqual({ ok: false, reason: 'admin' });
    const account = await db.collection('accounts').findOne({ _id: accountId });
    expect(account?.status).toBe('active');
    expect(account?.email).toBe('admin@epsilon.test');
  });

  it('rechaza una cuenta que ya no está activa', async () => {
    const accountId = await createAccount(db, { status: 'deleted' });

    expect(await deleteMemberAccount(db, accountId, now)).toEqual({
      ok: false,
      reason: 'not_found',
    });
    expect(await db.collection('accountEvents').countDocuments()).toBe(0);
  });
});

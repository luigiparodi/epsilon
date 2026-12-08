import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { recordAccountEvent } from '@/modules/auth/events';
import { revokeAllSessions } from '@/modules/auth/session';
import {
  describeUserAgent,
  listActiveSessions,
  revokeAllAccountSessions,
  revokeOtherSessions,
} from '@/modules/auth/sessions';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-08T13:00:00.000Z');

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
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  return _id;
}

async function createSessions(db: Db, accountId: ObjectId, count: number) {
  const sessions = db.collection('sessions');
  const ids: ObjectId[] = [];

  for (let index = 0; index < count; index += 1) {
    const _id = new ObjectId();
    ids.push(_id);
    await sessions.insertOne({
      _id,
      accountId,
      tokenHash: `hash-${index}`,
      expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1_000),
      createdAt: new Date(now.getTime() + index * 1_000),
      lastUsedAt: new Date(now.getTime() + index * 1_000),
      userAgent: index === 0 ? 'Chrome/131' : 'Firefox/133',
    });
  }

  return ids;
}

describeWithDatabase('seguridad de sesiones', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
  });

  it('lista sesiones activas sin exponer el hash del token', async () => {
    const accountId = await createAccount(db);
    await createSessions(db, accountId, 3);

    const sessions = await listActiveSessions(db, accountId, now);

    expect(sessions).toHaveLength(3);
    for (const session of sessions) {
      expect(session).not.toHaveProperty('tokenHash');
      expect(session.id).toHaveLength(24);
    }
    expect(describeUserAgent(sessions[0]?.userAgent)).toBeDefined();
  });

  it('cierra las demás sesiones sin tocar la actual', async () => {
    const accountId = await createAccount(db);
    const [current, ...others] = await createSessions(db, accountId, 3);

    if (!current) {
      throw new Error('No se creó la sesión actual.');
    }

    expect(await revokeOtherSessions(db, accountId, current, now)).toBe(2);

    const remaining = await listActiveSessions(db, accountId, now);
    expect(remaining.map((session) => session.id)).toEqual([current.toString()]);

    const revoked = await db
      .collection('sessions')
      .find({ _id: { $in: others } })
      .toArray();
    expect(revoked.every((session) => session.revokedAt instanceof Date)).toBe(true);
  });

  it('cierra todas las sesiones, incluida la actual', async () => {
    const accountId = await createAccount(db);
    await createSessions(db, accountId, 3);

    await revokeAllAccountSessions(db, accountId);

    expect(await listActiveSessions(db, accountId, now)).toEqual([]);
    expect(
      await db.collection('sessions').countDocuments({ revokedAt: { $exists: true } }),
    ).toBe(3);
  });

  it('la revocación global de sesiones no toca otras cuentas', async () => {
    const first = await createAccount(db);
    const second = await createAccount(db, {
      email: 'otra@epsilon.test',
      emailKey: 'otra@epsilon.test',
    });
    await createSessions(db, first, 2);
    await createSessions(db, second, 2);

    await revokeAllSessions(db, first);

    expect(await listActiveSessions(db, first, now)).toEqual([]);
    expect(await listActiveSessions(db, second, now)).toHaveLength(2);
  });

  it('los eventos guardan solo tipo, cuenta y fecha', async () => {
    const accountId = await createAccount(db);
    await recordAccountEvent(db, {
      type: 'sessions_revoked_others',
      accountId,
      now,
    });

    const event = await db.collection('accountEvents').findOne({ type: 'sessions_revoked_others' });
    expect(event).not.toBeNull();
    expect(Object.keys(event ?? {}).sort()).toEqual(['_id', 'accountId', 'createdAt', 'type']);
  });
});

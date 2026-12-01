import { ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountDoc, type SessionDoc } from '@/db/collections';
import { createToken, hashToken } from './tokens';

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1_000;
const USER_AGENT_MAX_LENGTH = 300;
/** El plan pide no escribir `lastUsedAt` en cada lectura. */
export const LAST_USED_UPDATE_MS = 5 * 60 * 1_000;

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

export async function createSession(
  db: Db,
  accountId: ObjectId,
  options: { userAgent?: string; now?: Date } = {},
): Promise<CreatedSession> {
  const now = options.now ?? new Date();
  const token = createToken();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

  await getCollections(db).sessions.insertOne({
    _id: new ObjectId(),
    accountId,
    tokenHash: hashToken(token),
    expiresAt,
    createdAt: now,
    lastUsedAt: now,
    userAgent: options.userAgent?.slice(0, USER_AGENT_MAX_LENGTH),
  });

  return { token, expiresAt };
}

export interface SessionWithAccount {
  session: SessionDoc;
  account: AccountDoc;
}

/** Sesión activa a partir de un token en claro, sin tocar cookies. */
export async function findSessionByToken(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<SessionWithAccount | null> {
  const { sessions, accounts } = getCollections(db);
  const session = await sessions.findOne({
    tokenHash: hashToken(token),
    revokedAt: { $exists: false },
    expiresAt: { $gt: now },
  });

  if (!session) {
    return null;
  }

  const account = await accounts.findOne({ _id: session.accountId, status: 'active' });

  if (!account) {
    return null;
  }

  if (now.getTime() - session.lastUsedAt.getTime() >= LAST_USED_UPDATE_MS) {
    // Actualización condicional: si otra petición ya movió la marca, no se pisa.
    await sessions.updateOne(
      { _id: session._id, lastUsedAt: session.lastUsedAt },
      { $set: { lastUsedAt: now } },
    );
    session.lastUsedAt = now;
  }

  return { session, account };
}

export async function revokeSession(db: Db, token: string): Promise<void> {
  await getCollections(db).sessions.updateOne(
    { tokenHash: hashToken(token), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllSessions(db: Db, accountId: ObjectId): Promise<void> {
  await getCollections(db).sessions.updateMany(
    { accountId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

import { createHash, randomBytes } from 'node:crypto';
import { ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountDoc, type SessionDoc } from '@/db/collections';

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1_000;
const USER_AGENT_MAX_LENGTH = 300;

export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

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
  const token = createSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

  await getCollections(db).sessions.insertOne({
    _id: new ObjectId(),
    accountId,
    tokenHash: hashSessionToken(token),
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
    tokenHash: hashSessionToken(token),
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

  return { session, account };
}

export async function revokeSession(db: Db, token: string): Promise<void> {
  await getCollections(db).sessions.updateOne(
    { tokenHash: hashSessionToken(token), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllSessions(db: Db, accountId: ObjectId): Promise<void> {
  await getCollections(db).sessions.updateMany(
    { accountId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
}

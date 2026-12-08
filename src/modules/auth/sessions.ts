import type { Db, ObjectId } from 'mongodb';
import { getCollections } from '@/db/collections';
import { revokeAllSessions } from './session';

export interface ActiveSession {
  id: string;
  createdAt: Date;
  lastUsedAt: Date;
  userAgent?: string;
}

/**
 * Sesiones que todavía autentican. La proyección excluye el hash del token:
 * ni siquiera el propietario debe recibirlo en el HTML.
 */
export async function listActiveSessions(
  db: Db,
  accountId: ObjectId,
  now: Date = new Date(),
  limit = 20,
): Promise<ActiveSession[]> {
  const { sessions } = getCollections(db);
  const documents = await sessions
    .find(
      {
        accountId,
        revokedAt: { $exists: false },
        expiresAt: { $gt: now },
      },
      {
        projection: { _id: 1, createdAt: 1, lastUsedAt: 1, userAgent: 1 },
      },
    )
    .sort({ lastUsedAt: -1 })
    .limit(limit)
    .toArray();

  return documents.map((session) => ({
    id: session._id.toString(),
    createdAt: session.createdAt,
    lastUsedAt: session.lastUsedAt,
    ...(session.userAgent ? { userAgent: session.userAgent } : {}),
  }));
}

/** Revoca todas las sesiones menos la que está haciendo la petición. */
export async function revokeOtherSessions(
  db: Db,
  accountId: ObjectId,
  currentSessionId: ObjectId,
  now: Date = new Date(),
): Promise<number> {
  const { sessions } = getCollections(db);
  const result = await sessions.updateMany(
    {
      accountId,
      _id: { $ne: currentSessionId },
      revokedAt: { $exists: false },
    },
    { $set: { revokedAt: now } },
  );

  return result.modifiedCount;
}

/** Revoca todas, incluida la actual. */
export async function revokeAllAccountSessions(
  db: Db,
  accountId: ObjectId,
): Promise<void> {
  await revokeAllSessions(db, accountId);
}

/** Etiqueta legible del agente; nunca se muestra la cadena completa. */
export function describeUserAgent(userAgent: string | undefined): string {
  if (!userAgent) {
    return 'Navegador';
  }

  if (/Edg\//.test(userAgent)) {
    return 'Microsoft Edge';
  }

  if (/OPR\//.test(userAgent)) {
    return 'Opera';
  }

  if (/Firefox\//.test(userAgent)) {
    return 'Firefox';
  }

  if (/Chrome\//.test(userAgent)) {
    return 'Chrome';
  }

  if (/Safari\//.test(userAgent)) {
    return 'Safari';
  }

  return 'Navegador';
}

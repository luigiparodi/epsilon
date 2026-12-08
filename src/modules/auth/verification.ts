import { ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import { createToken, hashToken } from './tokens';

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1_000;

export type ConsumeVerificationResult =
  | { ok: true; account: AccountDoc }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/**
 * Emite un enlace de verificación nuevo e invalida los anteriores que sigan
 * vivos. Solo se guarda el hash: el token en claro existe en el correo.
 */
export async function issueEmailVerificationToken(
  db: Db,
  accountId: ObjectId,
  now: Date = new Date(),
): Promise<string> {
  const { accountTokens } = getCollections(db);
  const token = createToken();

  await accountTokens.deleteMany({
    accountId,
    purpose: 'email_verification',
    consumedAt: { $exists: false },
  });

  await accountTokens.insertOne({
    _id: new ObjectId(),
    accountId,
    purpose: 'email_verification',
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt: new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS),
  });

  return token;
}

/**
 * Consume el token de forma atómica. Un enlace usado o caducado no puede
 * reutilizarse, y la marca de verificación solo se escribe una vez.
 */
export async function consumeEmailVerificationToken(
  db: Db,
  rawToken: string,
  now: Date = new Date(),
): Promise<ConsumeVerificationResult> {
  const { accounts, accountTokens } = getCollections(db);
  const tokenHash = hashToken(rawToken);

  const token = await accountTokens.findOneAndUpdate(
    {
      tokenHash,
      purpose: 'email_verification',
      consumedAt: { $exists: false },
      expiresAt: { $gt: now },
    },
    { $set: { consumedAt: now } },
    { returnDocument: 'after' },
  );

  if (!token) {
    const existing = await accountTokens.findOne({ tokenHash });

    if (!existing) {
      return { ok: false, reason: 'invalid' };
    }

    return { ok: false, reason: existing.consumedAt ? 'used' : 'expired' };
  }

  const account = await accounts.findOneAndUpdate(
    {
      _id: token.accountId,
      status: 'active',
      emailVerifiedAt: { $exists: false },
    },
    { $set: { emailVerifiedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  );

  if (account) {
    return { ok: true, account };
  }

  const current = await accounts.findOne({ _id: token.accountId, status: 'active' });

  if (!current) {
    return { ok: false, reason: 'invalid' };
  }

  // Ya estaba verificado: el enlace sigue siendo válido, pero no se reescribe.
  return { ok: true, account: current };
}

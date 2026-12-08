import { ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import {
  ACCOUNT_TOKEN_TTL_MS,
  consumeAccountToken,
  issueAccountToken,
} from './account-tokens';

export const EMAIL_VERIFICATION_TTL_MS = ACCOUNT_TOKEN_TTL_MS.email_verification;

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
  return issueAccountToken(db, { accountId, purpose: 'email_verification', now });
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
  const { accounts } = getCollections(db);
  const consumed = await consumeAccountToken(db, rawToken, 'email_verification', now);

  if (!consumed.ok) {
    return consumed;
  }

  const account = await accounts.findOneAndUpdate(
    {
      _id: consumed.token.accountId,
      status: 'active',
      emailVerifiedAt: { $exists: false },
    },
    { $set: { emailVerifiedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  );

  if (account) {
    return { ok: true, account };
  }

  const current = await accounts.findOne({ _id: consumed.token.accountId, status: 'active' });

  if (!current) {
    return { ok: false, reason: 'invalid' };
  }

  // Ya estaba verificado: el enlace sigue siendo válido, pero no se reescribe.
  return { ok: true, account: current };
}

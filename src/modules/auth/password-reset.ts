import type { ObjectId } from 'mongodb';
import type { Db } from 'mongodb';
import type { AccountDoc } from '@/db/collections';
import { getCollections } from '@/db/collections';
import { consumeAccountToken, issueAccountToken } from './account-tokens';
import { recordAccountEvent } from './events';
import { attemptKey } from './login';
import { hashPassword } from './password';
import { revokeAllSessions } from './session';

export type ConsumePasswordResetResult =
  | { ok: true; account: AccountDoc }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/** Emite el enlace de recuperación; el token anterior deja de servir. */
export async function issuePasswordResetToken(
  db: Db,
  accountId: ObjectId,
  now: Date = new Date(),
): Promise<string> {
  return issueAccountToken(db, { accountId, purpose: 'password_reset', now });
}

/**
 * Consume el token, cambia la contraseña y revoca todas las sesiones anteriores.
 * La cuenta debe seguir activa: una cuenta suspendida o eliminada no recupera
 * el acceso por esta vía.
 */
export async function consumePasswordReset(
  db: Db,
  rawToken: string,
  newPassword: string,
  now: Date = new Date(),
): Promise<ConsumePasswordResetResult> {
  const consumed = await consumeAccountToken(db, rawToken, 'password_reset', now);

  if (!consumed.ok) {
    return consumed;
  }

  const { accounts, loginAttempts } = getCollections(db);
  const passwordHash = await hashPassword(newPassword);
  const account = await accounts.findOneAndUpdate(
    { _id: consumed.token.accountId, status: 'active' },
    { $set: { passwordHash, mustChangePassword: false, updatedAt: now } },
    { returnDocument: 'after' },
  );

  if (!account) {
    return { ok: false, reason: 'invalid' };
  }

  await revokeAllSessions(db, account._id);

  if (account.emailKey) {
    await loginAttempts.deleteMany({ key: attemptKey('account', account.emailKey) });
  }

  await recordAccountEvent(db, {
    type: 'password_reset_completed',
    accountId: account._id,
    now,
  });

  return { ok: true, account };
}

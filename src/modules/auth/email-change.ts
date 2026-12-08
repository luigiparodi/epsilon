import { MongoServerError, type Db, type ObjectId } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import { consumeAccountToken, issueAccountToken } from './account-tokens';
import { normalizeEmail } from './email';
import { recordAccountEvent } from './events';

export interface PendingEmailChange {
  email: string;
  expiresAt: Date;
}

/** Emite el enlace al correo nuevo; el token anterior deja de servir. */
export async function issueEmailChangeToken(
  db: Db,
  input: { accountId: ObjectId; email: string; now?: Date },
): Promise<string> {
  const email = input.email.trim();

  return issueAccountToken(db, {
    accountId: input.accountId,
    purpose: 'email_change',
    email,
    emailKey: normalizeEmail(email),
    now: input.now,
  });
}

/** Cambio pendiente más reciente, si sigue vigente. */
export async function findPendingEmailChange(
  db: Db,
  accountId: ObjectId,
  now: Date = new Date(),
): Promise<PendingEmailChange | null> {
  const { accountTokens } = getCollections(db);
  const token = await accountTokens.findOne(
    {
      accountId,
      purpose: 'email_change',
      consumedAt: { $exists: false },
      expiresAt: { $gt: now },
    },
    { sort: { createdAt: -1 }, projection: { email: 1, expiresAt: 1 } },
  );

  return token?.email ? { email: token.email, expiresAt: token.expiresAt } : null;
}

export type ConsumeEmailChangeResult =
  | { ok: true; account: AccountDoc; previousEmail?: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' | 'taken' };

/**
 * Consume el token y cambia el correo. La dirección anterior solo se devuelve
 * para enviarle el aviso: no se modifica hasta que la nueva queda confirmada.
 */
export async function consumeEmailChange(
  db: Db,
  rawToken: string,
  now: Date = new Date(),
): Promise<ConsumeEmailChangeResult> {
  const consumed = await consumeAccountToken(db, rawToken, 'email_change', now);

  if (!consumed.ok) {
    return consumed;
  }

  const targetEmail = consumed.token.email;
  const targetKey = consumed.token.emailKey;

  if (!targetEmail || !targetKey) {
    return { ok: false, reason: 'invalid' };
  }

  const { accounts } = getCollections(db);
  const current = await accounts.findOne({
    _id: consumed.token.accountId,
    status: 'active',
  });

  if (!current) {
    return { ok: false, reason: 'invalid' };
  }

  const owned = await accounts.findOne({
    emailKey: targetKey,
    _id: { $ne: current._id },
  });

  if (owned) {
    return { ok: false, reason: 'taken' };
  }

  try {
    const account = await accounts.findOneAndUpdate(
      { _id: current._id, status: 'active' },
      {
        $set: {
          email: targetEmail,
          emailKey: targetKey,
          emailVerifiedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' },
    );

    if (!account) {
      return { ok: false, reason: 'invalid' };
    }

    await recordAccountEvent(db, {
      type: 'email_change_completed',
      accountId: account._id,
      now,
    });

    return { ok: true, account, previousEmail: current.email };
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, reason: 'taken' };
    }

    throw error;
  }
}

import type { Db, ObjectId } from 'mongodb';
import { getCollections } from '@/db/collections';
import { anonymizeCommentsByAuthor } from '@/modules/comments/repository';
import { recordAccountEvent } from './events';
import { attemptKey } from './login';

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; reason: 'admin' | 'not_found' | 'not_member' };

/**
 * Baja inmediata e irreversible. Todo ocurre en una transacción: comentarios
 * anonimizados, sesiones y tokens eliminados, cuenta reducida a un tombstone
 * sin PII y evento de auditoría.
 */
export async function deleteMemberAccount(
  db: Db,
  accountId: ObjectId,
  now: Date = new Date(),
): Promise<DeleteAccountResult> {
  const transaction = db.client.startSession();

  try {
    return await transaction.withTransaction(async (): Promise<DeleteAccountResult> => {
      const { accounts, accountTokens, sessions, loginAttempts } = getCollections(db);
      const account = await accounts.findOne({ _id: accountId }, { session: transaction });

      if (!account || account.status !== 'active') {
        return { ok: false, reason: 'not_found' };
      }

      if (account.role === 'admin') {
        return { ok: false, reason: 'admin' };
      }

      if (account.role !== 'member') {
        return { ok: false, reason: 'not_member' };
      }

      await anonymizeCommentsByAuthor(db, accountId, now, transaction);
      await sessions.deleteMany({ accountId }, { session: transaction });
      await accountTokens.deleteMany({ accountId }, { session: transaction });

      if (account.emailKey) {
        await loginAttempts.deleteMany(
          { key: attemptKey('account', account.emailKey) },
          { session: transaction },
        );
      }

      await accounts.updateOne(
        { _id: accountId, status: 'active', role: 'member' },
        {
          $set: {
            status: 'deleted',
            displayName: 'Miembro',
            mustChangePassword: false,
            updatedAt: now,
            deletedAt: now,
          },
          $unset: {
            email: '',
            emailKey: '',
            passwordHash: '',
            bio: '',
            avatarUrl: '',
            emailVerifiedAt: '',
          },
        },
        { session: transaction },
      );

      await recordAccountEvent(
        db,
        { type: 'account_deleted', accountId, now },
        { session: transaction },
      );

      return { ok: true };
    });
  } finally {
    await transaction.endSession();
  }
}

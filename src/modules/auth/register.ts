import { MongoServerError, ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import { normalizeEmail } from './email';
import { hashPassword } from './password';

export interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
}

export type RegisterResult =
  | { ok: true; account: AccountDoc }
  | { ok: false; reason: 'email_taken' };

/**
 * Crea una cuenta de miembro activa. La verificación de propiedad del correo
 * queda pendiente: se marca `emailVerifiedAt` cuando exista el envío de correo.
 */
export async function createMemberAccount(
  db: Db,
  input: RegisterInput,
  now: Date = new Date(),
): Promise<RegisterResult> {
  const { accounts } = getCollections(db);
  const email = normalizeEmail(input.email);
  const existing = await accounts.findOne({ emailKey: email });

  if (existing) {
    return { ok: false, reason: 'email_taken' };
  }

  const account: AccountDoc = {
    _id: new ObjectId(),
    email,
    emailKey: email,
    passwordHash: await hashPassword(input.password),
    role: 'member',
    status: 'active',
    displayName: input.displayName.replace(/\s+/g, ' ').trim(),
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await accounts.insertOne(account);
  } catch (error) {
    // Dos registros simultáneos con el mismo correo compiten por el índice único.
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, reason: 'email_taken' };
    }

    throw error;
  }

  return { ok: true, account };
}

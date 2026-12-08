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
  | { ok: true; created: true; account: AccountDoc }
  | { ok: true; created: false };

/**
 * Crea una cuenta de miembro activa. El hash se calcula antes de insertar para
 * que el coste sea el mismo exista o no el correo, y el índice único resuelve
 * la carrera. Nunca se abre sesión aquí: la respuesta no debe revelar si la
 * cuenta ya existía.
 */
export async function createMemberAccount(
  db: Db,
  input: RegisterInput,
  now: Date = new Date(),
): Promise<RegisterResult> {
  const { accounts } = getCollections(db);
  const email = normalizeEmail(input.email);
  const passwordHash = await hashPassword(input.password);

  const account: AccountDoc = {
    _id: new ObjectId(),
    email,
    emailKey: email,
    passwordHash,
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
      return { ok: true, created: false };
    }

    throw error;
  }

  return { ok: true, created: true, account };
}

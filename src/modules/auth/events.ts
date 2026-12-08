import { ObjectId, type ClientSession, type Db } from 'mongodb';
import { getCollections, type AccountEventType } from '@/db/collections';

export interface AccountEventInput {
  type: AccountEventType;
  accountId?: ObjectId;
  now?: Date;
}

/**
 * Registra un evento de auditoría sin PII. El tipo de entrada no admite correo,
 * nombre, IP, agente ni token, así que esos datos no pueden llegar a la
 * colección por accidente.
 */
export async function recordAccountEvent(
  db: Db,
  input: AccountEventInput,
  options: { session?: ClientSession } = {},
): Promise<void> {
  await getCollections(db).accountEvents.insertOne(
    {
      _id: new ObjectId(),
      type: input.type,
      ...(input.accountId ? { accountId: input.accountId } : {}),
      createdAt: input.now ?? new Date(),
    },
    options.session ? { session: options.session } : undefined,
  );
}

/**
 * Variante para caminos donde la auditoría no debe romper la operación
 * principal, como un intento de acceso fallido.
 */
export async function recordAccountEventSafely(
  db: Db,
  input: AccountEventInput,
): Promise<void> {
  try {
    await recordAccountEvent(db, input);
  } catch (error) {
    console.error('No se pudo registrar el evento de cuenta.', error);
  }
}

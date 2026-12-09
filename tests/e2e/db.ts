import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { hash } from '@node-rs/argon2';
import { MongoClient, ObjectId, type Db } from 'mongodb';
import { E2E_MONGODB_DB } from './config.ts';

const ARGON_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/**
 * Las pruebas de navegador siembran cuentas directamente en la base `_e2e`,
 * igual que `prepare.ts`. Así no dependen de datos de producción.
 */
function resolveUri(): string {
  if (process.env.MONGODB_URI) {
    return process.env.MONGODB_URI;
  }

  try {
    const contents = readFileSync(new URL('../../.env', import.meta.url), 'utf8');
    const line = contents.split(/\r?\n/).find((item) => item.startsWith('MONGODB_URI='));

    if (line) {
      return line.slice('MONGODB_URI='.length).trim().replace(/^["']|["']$/g, '');
    }
  } catch {
    // Sin `.env` la variable debe venir del entorno del runner.
  }

  throw new Error('MONGODB_URI no está configurada para las pruebas de Playwright.');
}

export async function withDb<T>(run: (db: Db) => Promise<T>): Promise<T> {
  const client = new MongoClient(resolveUri(), { serverSelectionTimeoutMS: 8_000 });

  try {
    await client.connect();
    return await run(client.db(E2E_MONGODB_DB));
  } finally {
    await client.close();
  }
}

export interface SeededMember {
  id: ObjectId;
  email: string;
  password: string;
}

const DEFAULT_PASSWORD = 'clave-de-prueba-2026';

/** Crea un miembro con un correo único para aislar cada prueba. */
export async function createMember(
  db: Db,
  options: { password?: string } = {},
): Promise<SeededMember> {
  const email = `miembro-${randomUUID()}@epsilon.test`;
  const password = options.password ?? DEFAULT_PASSWORD;
  const now = new Date();
  const id = new ObjectId();

  await db.collection('accounts').insertOne({
    _id: id,
    email,
    emailKey: email,
    passwordHash: await hash(password, ARGON_OPTIONS),
    role: 'member',
    status: 'active',
    displayName: 'Miembro de Prueba',
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
  });

  return { id, email, password };
}

export async function removeMember(db: Db, accountId: ObjectId): Promise<void> {
  await Promise.all([
    db.collection('accounts').deleteOne({ _id: accountId }),
    db.collection('sessions').deleteMany({ accountId }),
    db.collection('comments').deleteMany({ authorId: accountId }),
  ]);
}

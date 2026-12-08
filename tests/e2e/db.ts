import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { hash } from '@node-rs/argon2';
import { MongoClient, ObjectId, type Db } from 'mongodb';
import { E2E_MONGODB_DB } from './config.ts';

const ARGON_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/**
 * Las pruebas de navegador siembran cuentas y tokens directamente en la base
 * `_e2e`, igual que `prepare.ts`. Así no dependen del proveedor de correo ni de
 * claves que el webServer no define.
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

/** Crea un miembro verificado con un correo único para aislar cada prueba. */
export async function createMember(
  db: Db,
  options: { verified?: boolean; password?: string } = {},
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
    ...(options.verified === false ? {} : { emailVerifiedAt: now }),
    createdAt: now,
    updatedAt: now,
  });

  return { id, email, password };
}

export type SeededTokenPurpose = 'password_reset' | 'email_change' | 'email_verification';

/** Inserta el hash de un token con la misma forma que genera la app. */
export async function seedToken(
  db: Db,
  accountId: ObjectId,
  purpose: SeededTokenPurpose,
  options: { ttlMs?: number; email?: string; now?: Date } = {},
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const now = options.now ?? new Date();
  const ttlMs = options.ttlMs ?? (purpose === 'email_verification' ? 24 * 60 * 60 * 1_000 : 60 * 60 * 1_000);

  await db.collection('accountTokens').insertOne({
    _id: new ObjectId(),
    accountId,
    purpose,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    ...(options.email
      ? { email: options.email, emailKey: options.email.trim().toLowerCase() }
      : {}),
    createdAt: now,
    expiresAt: new Date(now.getTime() + ttlMs),
  });

  return token;
}

export async function removeMember(db: Db, accountId: ObjectId): Promise<void> {
  await Promise.all([
    db.collection('accounts').deleteOne({ _id: accountId }),
    db.collection('sessions').deleteMany({ accountId }),
    db.collection('accountTokens').deleteMany({ accountId }),
    db.collection('comments').deleteMany({ authorId: accountId }),
  ]);
}

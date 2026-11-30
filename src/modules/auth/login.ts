import type { Db } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import { verifyPassword } from './password';

export const LOGIN_WINDOW_MS = 15 * 60 * 1_000;
export const MAX_LOGIN_ATTEMPTS = 10;

export type LoginResult =
  | { ok: true; account: AccountDoc }
  | { ok: false; reason: 'invalid' | 'rate_limited' };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Inicio de la ventana fija de conteo, en múltiplos de `windowMs`. */
export function windowStartFor(now: Date, windowMs: number = LOGIN_WINDOW_MS): Date {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

async function countFailure(db: Db, key: string, windowStart: Date): Promise<void> {
  const { loginAttempts } = getCollections(db);
  const expiresAt = new Date(windowStart.getTime() + LOGIN_WINDOW_MS * 2);

  try {
    await loginAttempts.updateOne(
      { key, windowStart },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true },
    );
  } catch {
    // Dos peticiones simultáneas pueden competir por el upsert del índice único:
    // el segundo intento solo suma sobre el documento que ya existe.
    await loginAttempts.updateOne({ key, windowStart }, { $inc: { count: 1 } });
  }
}

export async function attemptLogin(
  db: Db,
  email: string,
  password: string,
  now: Date = new Date(),
): Promise<LoginResult> {
  const { accounts, loginAttempts } = getCollections(db);
  const emailKey = normalizeEmail(email);
  const key = `email:${emailKey}`;
  const windowStart = windowStartFor(now);

  const attempts = await loginAttempts.findOne({ key, windowStart });

  if ((attempts?.count ?? 0) >= MAX_LOGIN_ATTEMPTS) {
    return { ok: false, reason: 'rate_limited' };
  }

  const account = await accounts.findOne({ emailKey, status: 'active' });
  const valid = await verifyPassword(account?.passwordHash, password);

  if (!valid || !account) {
    await countFailure(db, key, windowStart);
    return { ok: false, reason: 'invalid' };
  }

  await loginAttempts.deleteMany({ key });
  return { ok: true, account };
}

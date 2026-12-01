import { createHash } from 'node:crypto';
import type { Db } from 'mongodb';
import { getCollections, type AccountDoc } from '@/db/collections';
import { normalizeEmail } from './email';
import { verifyPassword } from './password';

export const LOGIN_WINDOW_MS = 15 * 60 * 1_000;
/** Cinco fallos por cuenta y por origen dentro de la ventana. */
export const MAX_LOGIN_ATTEMPTS = 5;

export type LoginResult =
  | { ok: true; account: AccountDoc }
  | { ok: false; reason: 'invalid' | 'rate_limited' };

export interface LoginContext {
  now?: Date;
  origin?: string;
}

/** Inicio de la ventana fija de conteo, en múltiplos de `windowMs`. */
export function windowStartFor(now: Date, windowMs: number = LOGIN_WINDOW_MS): Date {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

/** IP del proxy de Vercel o del encabezado estándar; nunca se guarda en claro. */
export function requestOrigin(headers: Pick<Headers, 'get'>): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const real = headers.get('x-real-ip')?.trim();

  return normalizeOrigin(forwarded || real);
}

export function normalizeOrigin(origin: string | undefined): string {
  const trimmed = origin?.trim();
  return trimmed ? trimmed.slice(0, 120) : 'local';
}

/** La colección guarda solo el hash de la cuenta y del origen. */
export function attemptKey(scope: 'account' | 'origin', value: string): string {
  return `${scope}:${createHash('sha256').update(value).digest('hex')}`;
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
  context: LoginContext = {},
): Promise<LoginResult> {
  const { accounts, loginAttempts } = getCollections(db);
  const now = context.now ?? new Date();
  const emailKey = normalizeEmail(email);
  const origin = normalizeOrigin(context.origin);
  const keys = [attemptKey('account', emailKey), attemptKey('origin', origin)];
  const windowStart = windowStartFor(now);

  const attempts = await loginAttempts
    .find({ key: { $in: keys }, windowStart })
    .toArray();

  if (attempts.some((attempt) => attempt.count >= MAX_LOGIN_ATTEMPTS)) {
    return { ok: false, reason: 'rate_limited' };
  }

  const account = await accounts.findOne({ emailKey, status: 'active' });
  const valid = await verifyPassword(account?.passwordHash, password);

  if (!valid || !account) {
    await Promise.all(keys.map((key) => countFailure(db, key, windowStart)));
    return { ok: false, reason: 'invalid' };
  }

  await loginAttempts.deleteMany({ key: { $in: keys } });
  return { ok: true, account };
}

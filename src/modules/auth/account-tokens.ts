import { ObjectId, type Db } from 'mongodb';
import { getCollections, type AccountTokenDoc, type AccountTokenPurpose } from '@/db/collections';
import { createToken, hashToken } from './tokens';

/**
 * Caducidad por propósito. La verificación conserva las 24 h que ya usa el
 * flujo de `008`; recuperación y cambio de correo cumplen el máximo de 60 min
 * de NFR-002.
 */
export const ACCOUNT_TOKEN_TTL_MS: Record<AccountTokenPurpose, number> = {
  email_verification: 24 * 60 * 60 * 1_000,
  password_reset: 60 * 60 * 1_000,
  email_change: 60 * 60 * 1_000,
};

export interface IssueAccountTokenInput {
  accountId: ObjectId;
  purpose: AccountTokenPurpose;
  /** Correo destino; solo se usa en `email_change`. */
  email?: string;
  emailKey?: string;
  now?: Date;
  ttlMs?: number;
}

/**
 * Emite un token nuevo e invalida los no consumidos del mismo propósito. Solo
 * se guarda el hash: el valor en claro existe únicamente en el correo.
 */
export async function issueAccountToken(
  db: Db,
  input: IssueAccountTokenInput,
): Promise<string> {
  const { accountTokens } = getCollections(db);
  const now = input.now ?? new Date();
  const token = createToken();

  await accountTokens.deleteMany({
    accountId: input.accountId,
    purpose: input.purpose,
    consumedAt: { $exists: false },
  });

  await accountTokens.insertOne({
    _id: new ObjectId(),
    accountId: input.accountId,
    purpose: input.purpose,
    tokenHash: hashToken(token),
    ...(input.email ? { email: input.email } : {}),
    ...(input.emailKey ? { emailKey: input.emailKey } : {}),
    createdAt: now,
    expiresAt: new Date(now.getTime() + (input.ttlMs ?? ACCOUNT_TOKEN_TTL_MS[input.purpose])),
  });

  return token;
}

export type ConsumeAccountTokenResult =
  | { ok: true; token: AccountTokenDoc }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/**
 * Consume el token de forma atómica: un enlace usado o caducado no habilita
 * ninguna acción. El propósito forma parte de la consulta, así que un token de
 * verificación no sirve para recuperar una contraseña.
 */
export async function consumeAccountToken(
  db: Db,
  rawToken: string,
  purpose: AccountTokenPurpose,
  now: Date = new Date(),
): Promise<ConsumeAccountTokenResult> {
  const { accountTokens } = getCollections(db);
  const tokenHash = hashToken(rawToken);

  const token = await accountTokens.findOneAndUpdate(
    {
      tokenHash,
      purpose,
      consumedAt: { $exists: false },
      expiresAt: { $gt: now },
    },
    { $set: { consumedAt: now } },
    { returnDocument: 'after' },
  );

  if (token) {
    return { ok: true, token };
  }

  const existing = await accountTokens.findOne({ tokenHash, purpose });

  if (!existing) {
    return { ok: false, reason: 'invalid' };
  }

  return { ok: false, reason: existing.consumedAt ? 'used' : 'expired' };
}

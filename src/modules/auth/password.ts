import { hash, verify } from '@node-rs/argon2';

export { MIN_PASSWORD_LENGTH, isStrongPassword } from './policy';

/** @node-rs/argon2 usa Argon2id por defecto; la prueba unitaria verifica el prefijo. */
export const PASSWORD_HASH_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

let dummyHash: Promise<string> | undefined;

/**
 * Hash descartable para verificar igual cuando la cuenta no existe o está
 * inactiva: evita que el tiempo de respuesta revele si el correo está dado de alta.
 */
function getDummyHash(): Promise<string> {
  dummyHash ??= hash('epsilon-timing-equalizer', PASSWORD_HASH_OPTIONS);
  return dummyHash;
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_HASH_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string | undefined,
  password: string,
): Promise<boolean> {
  if (!passwordHash) {
    await verify(await getDummyHash(), password).catch(() => false);
    return false;
  }

  return verify(passwordHash, password).catch(() => false);
}

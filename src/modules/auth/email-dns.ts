import { resolve4, resolve6, resolveMx } from 'node:dns/promises';

const DEFAULT_TIMEOUT_MS = 3_000;

/** Errores que indican que el dominio no existe o no tiene registros. */
const NO_RECORD_ERRORS = new Set(['ENOTFOUND', 'ENODATA', 'ENOTIMP']);

/** Errores transitorios del resolutor: no se usa para rechazar una cuenta. */
const TRANSIENT_ERRORS = new Set([
  'EAI_AGAIN',
  'ETIMEOUT',
  'ECONNREFUSED',
  'ESERVFAIL',
  'EREFUSED',
  'dns_timeout',
]);

function errorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }

  return undefined;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(Object.assign(new Error('dns_timeout'), { code: 'dns_timeout' }));
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Comprueba que el dominio pueda recibir correo. Si el resolutor falla por un
 * problema pasajero se deja pasar: es mejor aceptar un dominio dudoso que
 * bloquear a alguien real por un DNS lento.
 */
export async function domainAcceptsMail(
  domain: string,
  options: { timeoutMs?: number } = {},
): Promise<boolean> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  try {
    const records = await withTimeout(resolveMx(domain), timeoutMs);

    if (records.length > 0) {
      return true;
    }
  } catch (error) {
    const code = errorCode(error);

    if (code && TRANSIENT_ERRORS.has(code)) {
      return true;
    }

    if (!code || !NO_RECORD_ERRORS.has(code)) {
      return true;
    }
  }

  // Sin MX, el RFC 5321 permite entregar al registro A/AAAA del dominio.
  const [ipv4, ipv6] = await Promise.allSettled([
    withTimeout(resolve4(domain), timeoutMs),
    withTimeout(resolve6(domain), timeoutMs),
  ]);

  if (ipv4.status === 'fulfilled' && ipv4.value.length > 0) {
    return true;
  }

  if (ipv6.status === 'fulfilled' && ipv6.value.length > 0) {
    return true;
  }

  const failures = [ipv4, ipv6]
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => errorCode(result.reason));

  return failures.some((code) => code !== undefined && TRANSIENT_ERRORS.has(code));
}

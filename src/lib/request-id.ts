/**
 * Identificador de petición compartido por el proxy, los logs y Sentry.
 * Se acepta un valor entrante solo si tiene una forma segura y acotada; en
 * cualquier otro caso se genera uno nuevo para no permitir inyección en
 * cabeceras ni en el registro estructurado.
 */
export const REQUEST_ID_HEADER = 'x-request-id';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export function normalizeRequestId(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const candidate = value.trim();

  return REQUEST_ID_PATTERN.test(candidate) ? candidate : null;
}

export function createRequestId(): string {
  return crypto.randomUUID();
}

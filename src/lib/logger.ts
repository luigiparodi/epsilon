export type LogLevel = 'info' | 'warn' | 'error';

/**
 * Claves que nunca deben llegar al registro. La lista es deliberadamente
 * amplia: cualquier campo con estos nombres se descarta antes de serializar.
 */
const SENSITIVE_KEY = /(cookie|authorization|password|secret|token|uri)/i;

function sanitize(fields: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(fields)) {
    if (!SENSITIVE_KEY.test(key)) {
      clean[key] = value;
    }
  }

  return clean;
}

/**
 * Escribe una línea JSON con nivel, hora, mensaje y contexto. No registra
 * cookies, cuerpos ni credenciales; los llamadores solo pasan metadatos.
 */
export function log(
  level: LogLevel,
  message: string,
  fields: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    message,
    ...sanitize(fields),
  });

  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export interface RequestLogEntry {
  requestId: string;
  method: string;
  path: string;
  durationMs: number;
}

/** Registro de una petición completada, sin query string ni cabeceras. */
export function logRequest(entry: RequestLogEntry): void {
  log('info', 'request.completed', {
    requestId: entry.requestId,
    method: entry.method,
    path: entry.path,
    durationMs: entry.durationMs,
  });
}

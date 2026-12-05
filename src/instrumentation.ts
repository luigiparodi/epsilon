import type { Instrumentation } from 'next';
import { captureRequestError } from './lib/sentry-request';

/**
 * Inicializa Sentry solo en el servidor (Node y edge). No se carga en el
 * cliente para no aumentar el JavaScript de la página pública.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

/**
 * Los errores de servidor viajan a Sentry con el `requestId` como etiqueta.
 * El proxy lo asigna y lo reenvía, de modo que la misma referencia aparece en
 * el log estructurado y en el evento.
 */
export const onRequestError: Instrumentation.onRequestError = captureRequestError;

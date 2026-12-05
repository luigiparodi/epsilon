import * as Sentry from '@sentry/nextjs';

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

export const onRequestError = Sentry.captureRequestError;

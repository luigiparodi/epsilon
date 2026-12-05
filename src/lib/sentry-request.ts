import * as Sentry from '@sentry/nextjs';
import type { Instrumentation } from 'next';
import { REQUEST_ID_HEADER, normalizeRequestId } from './request-id';

type RequestInfo = Parameters<Instrumentation.onRequestError>[1];
type RequestErrorContext = Parameters<Instrumentation.onRequestError>[2];

/**
 * Busca el identificador en las cabeceras sin depender de mayúsculas y lo
 * valida con las mismas reglas que el proxy. Así un valor manipulado nunca
 * llega como etiqueta a Sentry.
 */
export function getRequestId(
  headers: RequestInfo['headers'],
): string | undefined {
  const entry = Object.entries(headers).find(
    ([key]) => key.toLowerCase() === REQUEST_ID_HEADER,
  );
  const value = entry?.[1];
  const candidate = Array.isArray(value) ? value[0] : value;

  return normalizeRequestId(candidate) ?? undefined;
}

/**
 * Captura un error de servidor con el mismo `requestId` que registra el proxy.
 * Esa etiqueta es la que permite cruzar una línea de `request.completed` con el
 * evento correspondiente en Sentry.
 */
export function captureRequestError(
  error: unknown,
  request: RequestInfo,
  context: RequestErrorContext,
): void {
  const requestId = getRequestId(request.headers);

  Sentry.withScope((scope) => {
    if (requestId) {
      scope.setTag('request_id', requestId);
    }

    scope.setContext('next', {
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
    });

    Sentry.captureRequestError(error, request, context);
  });
}

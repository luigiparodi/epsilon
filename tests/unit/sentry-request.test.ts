import { beforeEach, describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => {
  const scope = { setTag: vi.fn(), setContext: vi.fn() };

  return {
    scope,
    withScope: vi.fn((callback: (current: typeof scope) => void) => callback(scope)),
    captureRequestError: vi.fn(),
  };
});

vi.mock('@sentry/nextjs', () => ({
  withScope: sentry.withScope,
  captureRequestError: sentry.captureRequestError,
}));

import { captureRequestError, getRequestId } from '@/lib/sentry-request';

const context = {
  routerKind: 'App Router' as const,
  routePath: '/blog/[slug]',
  routeType: 'render' as const,
  revalidateReason: undefined,
};

const request = {
  path: '/blog/bienvenida',
  method: 'GET',
  headers: { 'x-request-id': 'peticion-12345678' },
};

describe('getRequestId', () => {
  it('encuentra la cabecera sin distinguir mayúsculas', () => {
    expect(getRequestId({ 'X-Request-Id': 'peticion-12345678' })).toBe(
      'peticion-12345678',
    );
  });

  it('toma el primer valor cuando la cabecera llega repetida', () => {
    expect(
      getRequestId({ 'x-request-id': ['peticion-12345678', 'otro-12345678'] }),
    ).toBe('peticion-12345678');
  });

  it('descarta valores inválidos o ausentes', () => {
    expect(getRequestId({})).toBeUndefined();
    expect(getRequestId({ 'x-request-id': 'corto' })).toBeUndefined();
    expect(getRequestId({ 'x-request-id': 'no vale con espacios' })).toBeUndefined();
  });
});

describe('captureRequestError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('etiqueta el evento con el mismo requestId del log', () => {
    const error = new Error('fallo');

    captureRequestError(error, request, context);

    expect(sentry.withScope).toHaveBeenCalledTimes(1);
    expect(sentry.scope.setTag).toHaveBeenCalledWith(
      'request_id',
      'peticion-12345678',
    );
    expect(sentry.scope.setContext).toHaveBeenCalledWith('next', {
      routerKind: 'App Router',
      routePath: '/blog/[slug]',
      routeType: 'render',
    });
    expect(sentry.captureRequestError).toHaveBeenCalledWith(error, request, context);
  });

  it('captura el error aunque falte el identificador', () => {
    const error = new Error('fallo');
    const withoutId = { ...request, headers: {} };

    captureRequestError(error, withoutId, context);

    expect(sentry.scope.setTag).not.toHaveBeenCalled();
    expect(sentry.captureRequestError).toHaveBeenCalledWith(error, withoutId, context);
  });

  it('no usa como etiqueta un identificador inseguro', () => {
    const error = new Error('fallo');

    captureRequestError(
      error,
      { ...request, headers: { 'x-request-id': '<script>' } },
      context,
    );

    expect(sentry.scope.setTag).not.toHaveBeenCalled();
  });
});

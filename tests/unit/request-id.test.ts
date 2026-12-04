import { after, NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REQUEST_ID_HEADER,
  createRequestId,
  normalizeRequestId,
} from '@/lib/request-id';
import { proxy } from '@/proxy';

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();

  return { ...actual, after: vi.fn() };
});

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('identificador de petición', () => {
  it('acepta identificadores seguros y recorta espacios', () => {
    expect(normalizeRequestId('  abc12345  ')).toBe('abc12345');
    expect(normalizeRequestId('req-2026.12_04:abc')).toBe('req-2026.12_04:abc');
    expect(normalizeRequestId(createRequestId())).toMatch(UUID_PATTERN);
  });

  it('rechaza valores vacíos, demasiado cortos o con caracteres inseguros', () => {
    expect(normalizeRequestId(null)).toBeNull();
    expect(normalizeRequestId('')).toBeNull();
    expect(normalizeRequestId('corto')).toBeNull();
    expect(normalizeRequestId('con espacios y más texto')).toBeNull();
    expect(normalizeRequestId('salto\nlinea')).toBeNull();
    expect(normalizeRequestId('<script>alert(1)</script>')).toBeNull();
    expect(normalizeRequestId('a'.repeat(129))).toBeNull();
  });

  it('genera identificadores distintos', () => {
    expect(createRequestId()).not.toBe(createRequestId());
  });
});

describe('proxy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('devuelve el identificador entrante en la respuesta y al servidor', () => {
    const response = proxy(
      new NextRequest('https://epsilon.test/blog', {
        headers: { [REQUEST_ID_HEADER]: 'peticion-12345678' },
      }),
    );

    expect(response.headers.get(REQUEST_ID_HEADER)).toBe('peticion-12345678');
    expect(response.headers.get(`x-middleware-request-${REQUEST_ID_HEADER}`)).toBe(
      'peticion-12345678',
    );
  });

  it('genera un identificador nuevo cuando el entrante no es válido', () => {
    const response = proxy(
      new NextRequest('https://epsilon.test/blog', {
        headers: { [REQUEST_ID_HEADER]: 'no válido' },
      }),
    );

    expect(response.headers.get(REQUEST_ID_HEADER)).toMatch(UUID_PATTERN);
  });

  it('registra la petición al terminar con ruta, duración e identificador', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    proxy(
      new NextRequest('https://epsilon.test/blog?page=2', {
        headers: { [REQUEST_ID_HEADER]: 'peticion-12345678' },
      }),
    );

    expect(after).toHaveBeenCalledTimes(1);
    const callback = vi.mocked(after).mock.calls[0]?.[0];
    expect(typeof callback).toBe('function');

    if (typeof callback === 'function') {
      callback();
    }

    const line = JSON.parse(String(logSpy.mock.calls[0]?.[0])) as Record<string, unknown>;

    expect(line).toMatchObject({
      level: 'info',
      message: 'request.completed',
      requestId: 'peticion-12345678',
      method: 'GET',
      path: '/blog',
    });
    expect(line.durationMs).toBeGreaterThanOrEqual(0);

    logSpy.mockRestore();
  });
});

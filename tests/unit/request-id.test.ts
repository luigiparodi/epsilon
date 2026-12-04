import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  REQUEST_ID_HEADER,
  createRequestId,
  normalizeRequestId,
} from '@/lib/request-id';
import { proxy } from '@/proxy';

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
});

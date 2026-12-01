import { describe, expect, it } from 'vitest';
import { BLOG_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';

describe('paginación del blog', () => {
  it('usa la primera página por defecto', () => {
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam('')).toBe(1);
  });

  it('acepta números válidos y toma el primero si llegan repetidos', () => {
    expect(parsePageParam('3')).toBe(3);
    expect(parsePageParam(['2', '9'])).toBe(2);
  });

  it('normaliza valores inválidos a la primera página', () => {
    expect(parsePageParam('0')).toBe(1);
    expect(parsePageParam('-4')).toBe(1);
    expect(parsePageParam('abc')).toBe(1);
  });

  it('limita páginas absurdamente grandes', () => {
    expect(parsePageParam('99999999')).toBe(10_000);
  });

  it('expone un tamaño de página estable', () => {
    expect(BLOG_PAGE_SIZE).toBe(10);
  });
});

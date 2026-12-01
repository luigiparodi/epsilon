import { describe, expect, it } from 'vitest';
import { parseStatusFilter, parseTypeFilter } from '@/modules/content/admin';

describe('filtros del listado editorial', () => {
  it('normaliza valores válidos de estado', () => {
    expect(parseStatusFilter('draft')).toBe('draft');
    expect(parseStatusFilter('scheduled')).toBe('scheduled');
    expect(parseStatusFilter('published')).toBe('published');
    expect(parseStatusFilter('archived')).toBe('archived');
  });

  it('normaliza a "all" los estados vacíos o desconocidos', () => {
    expect(parseStatusFilter(undefined)).toBe('all');
    expect(parseStatusFilter('')).toBe('all');
    expect(parseStatusFilter('borrador')).toBe('all');
  });

  it('toma el primer valor cuando el parámetro llega repetido', () => {
    expect(parseStatusFilter(['draft', 'published'])).toBe('draft');
    expect(parseTypeFilter(['deep_dive', 'article'])).toBe('deep_dive');
  });

  it('normaliza valores válidos y desconocidos de tipo', () => {
    expect(parseTypeFilter('article')).toBe('article');
    expect(parseTypeFilter('case_study')).toBe('case_study');
    expect(parseTypeFilter('deep_dive')).toBe('deep_dive');
    expect(parseTypeFilter('newsletter')).toBe('all');
    expect(parseTypeFilter(undefined)).toBe('all');
  });
});

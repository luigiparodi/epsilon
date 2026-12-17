import { describe, expect, it } from 'vitest';
import {
  BLOG_POST_TYPES,
  SEARCH_PATH,
  WORK_POST_TYPES,
  publicPath,
  sectionPath,
  seriesPath,
  tagPath,
} from '@/modules/content/paths';

describe('rutas públicas', () => {
  it('publica los casos de estudio en /work', () => {
    expect(publicPath({ postType: 'case_study', slug: 'panel-editorial' })).toBe(
      '/work/panel-editorial',
    );
    expect(sectionPath('case_study')).toBe('/work');
  });

  it('mantiene artículos y análisis en /blog', () => {
    expect(publicPath({ postType: 'article', slug: 'nota' })).toBe('/blog/nota');
    expect(publicPath({ postType: 'deep_dive', slug: 'analisis' })).toBe('/blog/analisis');
    expect(sectionPath('article')).toBe('/blog');
    expect(sectionPath('deep_dive')).toBe('/blog');
  });

  it('separa los tipos de cada índice', () => {
    expect(BLOG_POST_TYPES).toEqual(['article', 'deep_dive']);
    expect(WORK_POST_TYPES).toEqual(['case_study']);
  });

  it('construye las rutas de descubrimiento', () => {
    expect(tagPath('diseno-editorial')).toBe('/tags/diseno-editorial');
    expect(seriesPath('construir-epsilon')).toBe('/series/construir-epsilon');
    expect(SEARCH_PATH).toBe('/search');
  });
});

import { describe, expect, it } from 'vitest';
import {
  MAX_TAGS,
  TAG_MAX_LENGTH,
  normalizeTagLabel,
  parseTags,
  resolveCanonicalTags,
  tagSlug,
} from '@/modules/content/tags';

describe('etiquetas', () => {
  it('recorta y colapsa los espacios sin cambiar la forma escrita', () => {
    expect(normalizeTagLabel('  Diseño   editorial  ')).toBe('Diseño editorial');
  });

  it('comparte slug entre variantes con distinta capitalización o acentos', () => {
    expect(tagSlug('Diseño editorial')).toBe('diseno-editorial');
    expect(tagSlug('diseno editorial')).toBe('diseno-editorial');
    expect(tagSlug('DISEÑO EDITORIAL')).toBe('diseno-editorial');
  });

  it('trata la ausencia de etiquetas como lista vacía', () => {
    expect(parseTags(undefined)).toEqual({ ok: true, tags: [] });
    expect(parseTags('')).toEqual({ ok: true, tags: [] });
    expect(parseTags('[]')).toEqual({ ok: true, tags: [] });
  });

  it('convierte una lista escrita en etiquetas con slug', () => {
    expect(parseTags(JSON.stringify(['Diseño', 'MongoDB']))).toEqual({
      ok: true,
      tags: [
        { slug: 'diseno', label: 'Diseño' },
        { slug: 'mongodb', label: 'MongoDB' },
      ],
    });
  });

  it('colapsa variantes de la misma etiqueta en una sola', () => {
    const result = parseTags(JSON.stringify(['Diseño', 'diseño', ' diseno ']));

    expect(result).toEqual({ ok: true, tags: [{ slug: 'diseno', label: 'Diseño' }] });
  });

  it('rechaza más de ocho etiquetas', () => {
    const many = Array.from({ length: MAX_TAGS + 1 }, (_, index) => `tema-${index}`);
    const result = parseTags(JSON.stringify(many));

    expect(result.ok).toBe(false);
  });

  it('rechaza etiquetas vacías o demasiado largas', () => {
    expect(parseTags(JSON.stringify(['  '])).ok).toBe(false);
    expect(parseTags(JSON.stringify(['a'.repeat(TAG_MAX_LENGTH + 1)])).ok).toBe(false);
  });

  it('rechaza etiquetas sin letras ni números', () => {
    expect(parseTags(JSON.stringify(['!!!'])).ok).toBe(false);
  });

  it('rechaza un JSON inválido con un mensaje propio', () => {
    expect(parseTags('{no es json')).toEqual({
      ok: false,
      message: 'No se pudieron leer las etiquetas.',
    });
  });

  it('reutiliza la etiqueta canónica existente cuando el slug coincide', () => {
    const parsed = parseTags(JSON.stringify(['diseno editorial', 'Nuevo tema']));

    if (!parsed.ok) {
      throw new Error('La lista debería ser válida.');
    }

    expect(
      resolveCanonicalTags(parsed.tags, [
        { slug: 'diseno-editorial', label: 'Diseño editorial' },
      ]),
    ).toEqual([
      { slug: 'diseno-editorial', label: 'Diseño editorial' },
      { slug: 'nuevo-tema', label: 'Nuevo tema' },
    ]);
  });
});

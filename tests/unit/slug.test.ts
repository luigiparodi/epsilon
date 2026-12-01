import { describe, expect, it } from 'vitest';
import {
  isReservedSlug,
  MAX_SLUG_LENGTH,
  normalizeSlug,
  validateSlug,
} from '@/modules/content/slug';

describe('slug', () => {
  it('normaliza mayúsculas, espacios y signos', () => {
    expect(normalizeSlug('Hola, Mundo!')).toBe('hola-mundo');
    expect(normalizeSlug('  Arquitectura   de la plataforma  ')).toBe(
      'arquitectura-de-la-plataforma',
    );
    expect(normalizeSlug('C++ & TypeScript')).toBe('c-typescript');
    expect(normalizeSlug('¿Qué es Epsilon?')).toBe('que-es-epsilon');
  });

  it('quita diacríticos y caracteres no ASCII', () => {
    expect(normalizeSlug('Añejo über Ñandú')).toBe('anejo-uber-nandu');
    expect(normalizeSlug('Diseño de productos')).toBe('diseno-de-productos');
  });

  it('colapsa guiones repetidos y recorta los extremos', () => {
    expect(normalizeSlug('---Hola---mundo---')).toBe('hola-mundo');
    expect(normalizeSlug('a___b')).toBe('a-b');
  });

  it('rechaza un slug vacío', () => {
    const result = validateSlug('¿¡!?');

    expect(result).toMatchObject({ ok: false, reason: 'empty' });
  });

  it('rechaza un slug demasiado largo', () => {
    const result = validateSlug('a'.repeat(MAX_SLUG_LENGTH + 1));

    expect(result).toMatchObject({ ok: false, reason: 'too_long' });
  });

  it('acepta un slug de longitud máxima', () => {
    const result = validateSlug('a'.repeat(MAX_SLUG_LENGTH));

    expect(result).toEqual({ ok: true, slug: 'a'.repeat(MAX_SLUG_LENGTH) });
  });

  it('rechaza slugs reservados después de normalizar', () => {
    expect(validateSlug('Admin')).toMatchObject({ ok: false, reason: 'reserved' });
    expect(validateSlug('sitemap.xml')).toMatchObject({ ok: false, reason: 'reserved' });
    expect(validateSlug('_next')).toMatchObject({ ok: false, reason: 'reserved' });
    expect(isReservedSlug('Cuenta')).toBe(true);
  });

  it('acepta un slug normalizado válido', () => {
    expect(validateSlug('Mi primera entrada')).toEqual({
      ok: true,
      slug: 'mi-primera-entrada',
    });
  });
});

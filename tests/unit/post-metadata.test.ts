import { describe, expect, it } from 'vitest';
import {
  EXCERPT_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  validatePostMetadata,
} from '@/modules/content/post-metadata';

function input(overrides: Partial<Parameters<typeof validatePostMetadata>[0]> = {}) {
  return {
    title: 'Una entrada de prueba',
    excerpt: 'Un resumen breve para la entrada.',
    postType: 'article',
    slug: 'una-entrada-de-prueba',
    coverImage: '/images/covers/epsilon.webp',
    ...overrides,
  };
}

describe('validación de metadatos', () => {
  it('acepta metadatos completos y normaliza el slug', () => {
    const result = validatePostMetadata(input({ slug: '¡Hola, Mundo!' }));

    expect(result).toEqual({
      ok: true,
      data: {
        title: 'Una entrada de prueba',
        excerpt: 'Un resumen breve para la entrada.',
        postType: 'article',
        slug: 'hola-mundo',
        coverImage: '/images/covers/epsilon.webp',
        tags: [],
      },
    });
  });

  it('genera el slug a partir del título cuando queda vacío', () => {
    const result = validatePostMetadata(input({ title: 'Diseño de APIs', slug: '  ' }));

    expect(result.ok && result.data.slug).toBe('diseno-de-apis');
  });

  it('recorta espacios de título, resumen y slug', () => {
    const result = validatePostMetadata(
      input({ title: '  Título  ', excerpt: '  Resumen  ', slug: '  slug-limpio  ' }),
    );

    expect(result.ok && result.data).toMatchObject({
      title: 'Título',
      excerpt: 'Resumen',
      slug: 'slug-limpio',
    });
  });

  it('señala cada campo vacío por separado', () => {
    const result = validatePostMetadata(input({ title: '   ', excerpt: '' }));

    expect(result.ok).toBe(false);
    expect(result.ok ? {} : result.fieldErrors).toEqual({
      title: 'Escribe un título.',
      excerpt: 'Escribe un resumen.',
    });
  });

  it('rechaza un tipo de entrada desconocido', () => {
    const result = validatePostMetadata(input({ postType: 'newsletter' }));

    expect(result.ok).toBe(false);
    expect(result.ok ? {} : result.fieldErrors.postType).toBe(
      'Elige un tipo de entrada válido.',
    );
  });

  it('rechaza slugs reservados y demasiado largos', () => {
    const reserved = validatePostMetadata(input({ slug: 'blog' }));
    const tooLong = validatePostMetadata(input({ slug: 'a'.repeat(81) }));

    expect(reserved.ok ? {} : reserved.fieldErrors.slug).toContain('reservado');
    expect(tooLong.ok ? {} : tooLong.fieldErrors.slug).toContain('80');
  });

  it('aplica los límites de longitud de título y resumen', () => {
    const title = validatePostMetadata(input({ title: 'a'.repeat(TITLE_MAX_LENGTH + 1) }));
    const excerpt = validatePostMetadata(input({ excerpt: 'a'.repeat(EXCERPT_MAX_LENGTH + 1) }));

    expect(title.ok ? {} : title.fieldErrors.title).toContain(String(TITLE_MAX_LENGTH));
    expect(excerpt.ok ? {} : excerpt.fieldErrors.excerpt).toContain(
      String(EXCERPT_MAX_LENGTH),
    );
  });

  it('exige una portada y solo acepta WebP', () => {
    const missing = validatePostMetadata(input({ coverImage: '   ' }));
    const png = validatePostMetadata(input({ coverImage: '/images/covers/epsilon.png' }));
    const remote = validatePostMetadata(
      input({ coverImage: 'https://cdn.example.com/portadas/epsilon.webp?w=1200' }),
    );

    expect(missing.ok ? {} : missing.fieldErrors.coverImage).toBe(
      'Ingresa la portada de la entrada.',
    );
    expect(png.ok ? {} : png.fieldErrors.coverImage).toContain('.webp');
    expect(remote.ok).toBe(true);
  });

  it('guarda la ficha de un caso de estudio', () => {
    const result = validatePostMetadata(
      input({
        postType: 'case_study',
        caseStudy: JSON.stringify({
          role: 'Tech lead',
          year: 2026,
          stack: 'Next.js, TypeScript',
          outcomes: [{ label: 'Latencia', value: '−40 %' }],
          links: [{ label: 'Demo', url: 'https://example.com', kind: 'demo' }],
        }),
      }),
    );

    expect(result.ok && result.data.caseStudy).toMatchObject({
      role: 'Tech lead',
      year: 2026,
      stack: ['Next.js', 'TypeScript'],
    });
  });

  it('señala una ficha inválida sin guardar el resto', () => {
    const result = validatePostMetadata(
      input({
        postType: 'case_study',
        caseStudy: JSON.stringify({ role: 'X', year: 1999 }),
      }),
    );

    expect(result.ok).toBe(false);
    expect(result.ok ? {} : result.fieldErrors.caseStudy).toContain('2000');
  });

  it('descarta la ficha cuando el tipo no es caso de estudio', () => {
    const result = validatePostMetadata(
      input({ postType: 'article', caseStudy: JSON.stringify({ role: 'X', year: 2026 }) }),
    );

    expect(result.ok).toBe(true);
    expect(result.ok ? result.data : {}).not.toHaveProperty('caseStudy');
  });

  it('normaliza etiquetas y guarda la serie con su orden', () => {
    const result = validatePostMetadata(
      input({
        tags: JSON.stringify(['Diseño', ' diseño ', 'MongoDB']),
        series: JSON.stringify({ title: 'Construir Epsilon', order: 2 }),
      }),
    );

    expect(result.ok && result.data.tags).toEqual([
      { slug: 'diseno', label: 'Diseño' },
      { slug: 'mongodb', label: 'MongoDB' },
    ]);
    expect(result.ok && result.data.series).toEqual({
      slug: 'construir-epsilon',
      title: 'Construir Epsilon',
      order: 2,
    });
  });

  it('señala etiquetas inválidas en su propio campo', () => {
    const tooMany = validatePostMetadata(
      input({ tags: JSON.stringify(Array.from({ length: 9 }, (_, index) => `tema-${index}`)) }),
    );
    const empty = validatePostMetadata(input({ tags: JSON.stringify(['  ']) }));

    expect(tooMany.ok ? {} : tooMany.fieldErrors.tags).toContain('8');
    expect(empty.ok ? {} : empty.fieldErrors.tags).toContain('vacía');
  });

  it('señala una serie con orden inválido en su propio campo', () => {
    const result = validatePostMetadata(
      input({ series: JSON.stringify({ title: 'Construir Epsilon', order: 0 }) }),
    );

    expect(result.ok).toBe(false);
    expect(result.ok ? {} : result.fieldErrors.series).toContain('1');
  });
});

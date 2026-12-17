import { describe, expect, it } from 'vitest';
import {
  SEARCH_QUERY_MAX_LENGTH,
  buildSearchText,
  parseSearchQuery,
  plainTextFromDocument,
} from '@/modules/content/search-text';

const rich = [
  { type: 'heading', level: 2, spans: [{ text: 'Primera parte' }] },
  { type: 'paragraph', spans: [{ text: 'Texto con ' }, { text: 'negrita', marks: ['bold'] }] },
  { type: 'quote', spans: [{ text: 'Una cita' }], citation: 'Alguien' },
  {
    type: 'list',
    ordered: false,
    items: [
      { spans: [{ text: 'Elemento' }] },
      {
        spans: [{ text: 'Elemento con hija' }],
        children: [{ type: 'list', ordered: true, items: [{ spans: [{ text: 'Subelemento' }] }] }],
      },
    ],
  },
  { type: 'callout', variant: 'note', title: [{ text: 'Aviso' }], spans: [{ text: 'Cuerpo del aviso' }] },
  { type: 'image', src: '/images/a.webp', alt: 'Texto alternativo', width: 10, height: 10 },
  { type: 'code', language: 'ts', code: 'const oculto = 1;' },
];

describe('texto de búsqueda', () => {
  it('aplana párrafos, encabezados, citas, listas, avisos e imágenes', () => {
    expect(plainTextFromDocument(rich, 2)).toBe(
      [
        'Primera parte',
        'Texto con negrita',
        'Una cita',
        'Alguien',
        'Elemento',
        'Elemento con hija',
        'Subelemento',
        'Aviso',
        'Cuerpo del aviso',
        'Texto alternativo',
      ].join('\n'),
    );
  });

  it('excluye el código del índice', () => {
    expect(plainTextFromDocument([{ type: 'code', language: 'ts', code: 'const oculto = 1;' }], 2)).toBe(
      '',
    );
  });

  it('lee también el esquema heredado', () => {
    const legacy = [
      { type: 'heading', level: 2, text: 'Título' },
      { type: 'paragraph', text: 'Párrafo antiguo' },
      { type: 'callout', variant: 'note', title: 'Nota', text: 'Cuerpo' },
    ];

    expect(plainTextFromDocument(legacy, 1)).toBe('Título\nPárrafo antiguo\nNota\nCuerpo');
  });

  it('devuelve vacío cuando el contenido no es válido o la versión es desconocida', () => {
    expect(plainTextFromDocument([{ type: 'paragraph' }], 2)).toBe('');
    expect(plainTextFromDocument(rich, 99)).toBe('');
    expect(plainTextFromDocument([], 2)).toBe('');
  });

  it('reconstruye el texto desde la entrada', () => {
    expect(buildSearchText({ content: rich, contentSchemaVersion: 2 })).toContain('Texto con negrita');
  });
});

describe('consulta de búsqueda', () => {
  it('recorta y colapsa espacios', () => {
    expect(parseSearchQuery('  diseño   editorial  ')).toEqual({
      ok: true,
      query: 'diseño editorial',
    });
  });

  it('exige al menos dos caracteres', () => {
    expect(parseSearchQuery(undefined)).toEqual({ ok: false, reason: 'too_short' });
    expect(parseSearchQuery('a')).toEqual({ ok: false, reason: 'too_short' });
    expect(parseSearchQuery('   a   ')).toEqual({ ok: false, reason: 'too_short' });
    expect(parseSearchQuery('ab').ok).toBe(true);
  });

  it('rechaza consultas desmedidas', () => {
    expect(parseSearchQuery('a'.repeat(SEARCH_QUERY_MAX_LENGTH))).toEqual({
      ok: true,
      query: 'a'.repeat(SEARCH_QUERY_MAX_LENGTH),
    });
    expect(parseSearchQuery('a'.repeat(SEARCH_QUERY_MAX_LENGTH + 1))).toEqual({
      ok: false,
      reason: 'too_long',
    });
  });

  it('acepta parámetros repetidos de la URL', () => {
    expect(parseSearchQuery(['mongo', 'otra'])).toEqual({ ok: true, query: 'mongo' });
  });
});

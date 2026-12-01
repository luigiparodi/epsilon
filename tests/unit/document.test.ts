import { describe, expect, it } from 'vitest';
import { LEGACY_CONTENT_SCHEMA_VERSION } from '@/modules/content/blocks';
import { toRenderableDocument } from '@/modules/content/document';
import { RICH_CONTENT_SCHEMA_VERSION } from '@/modules/content/rich-blocks';

describe('documento renderizable', () => {
  it('lee el formato v2 y conserva los bloques válidos', () => {
    const document = toRenderableDocument(
      [
        { type: 'paragraph', spans: [{ text: 'Hola.' }] },
        { type: 'heading', level: 2, spans: [{ text: 'Sección' }] },
      ],
      RICH_CONTENT_SCHEMA_VERSION,
    );

    expect(document.supported).toBe(true);
    expect(document.warnings).toEqual([]);
    expect(document.blocks).toHaveLength(2);
  });

  it('convierte los bloques v1 al modelo enriquecido', () => {
    const document = toRenderableDocument(
      [
        { type: 'paragraph', text: 'Un párrafo.' },
        { type: 'heading', level: 3, text: 'Un subtítulo' },
        {
          type: 'callout',
          variant: 'warning',
          title: 'Ojo',
          text: 'Cuidado con esto.',
        },
      ],
      LEGACY_CONTENT_SCHEMA_VERSION,
    );

    expect(document.supported).toBe(true);
    expect(document.blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Un párrafo.' }] },
      { type: 'heading', level: 3, spans: [{ text: 'Un subtítulo' }] },
      {
        type: 'callout',
        variant: 'warning',
        title: [{ text: 'Ojo' }],
        spans: [{ text: 'Cuidado con esto.' }],
      },
    ]);
  });

  it('omite los bloques desconocidos pero los conserva en el documento', () => {
    const document = toRenderableDocument(
      [
        { type: 'paragraph', spans: [{ text: 'Visible.' }] },
        { type: 'video', provider: 'youtube', videoId: 'abc' },
      ],
      RICH_CONTENT_SCHEMA_VERSION,
    );

    expect(document.supported).toBe(true);
    expect(document.blocks).toHaveLength(2);
    expect(document.warnings.join(' ')).toContain('video');
  });

  it('no rompe con una versión de esquema desconocida', () => {
    const document = toRenderableDocument([{ type: 'paragraph', text: 'Hola.' }], 99);

    expect(document.supported).toBe(false);
    expect(document.blocks).toEqual([]);
    expect(document.warnings.join(' ')).toContain('99');
  });

  it('informa los errores de validación sin lanzar', () => {
    const document = toRenderableDocument(
      [{ type: 'paragraph', spans: [] }],
      RICH_CONTENT_SCHEMA_VERSION,
    );

    expect(document.supported).toBe(true);
    expect(document.blocks).toEqual([]);
    expect(document.warnings.length).toBeGreaterThan(0);
  });

  it('rechaza un cuerpo vacío en v1', () => {
    const document = toRenderableDocument([], LEGACY_CONTENT_SCHEMA_VERSION);

    expect(document.supported).toBe(true);
    expect(document.blocks).toEqual([]);
    expect(document.warnings.join(' ')).toContain('vacío');
  });
});

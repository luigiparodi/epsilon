import { describe, expect, it } from 'vitest';
import { LEGACY_CONTENT_SCHEMA_VERSION } from '@/modules/content/blocks';
import {
  docToListBlock,
  docToParagraphSpans,
  docToQuoteSpans,
  editableBlocksFromContent,
  listToDoc,
  serializeEditableBlocks,
  spansToHeadingDoc,
  spansToParagraphDoc,
  spansToQuoteDoc,
  validateEditableBlocks,
  type EditableBlock,
} from '@/modules/content/editor';
import {
  RICH_CONTENT_SCHEMA_VERSION,
  type ListBlock,
} from '@/modules/content/rich-blocks';
import { normalizeLinkHref } from '@/modules/content/url-safety';

const richContent = [
  {
    type: 'paragraph',
    spans: [
      { text: 'Texto con ' },
      { text: 'negrita', marks: ['bold'] },
      { text: ' y un ' },
      { text: 'enlace', href: 'https://example.com' },
    ],
  },
  { type: 'heading', level: 2, spans: [{ text: 'Sección' }] },
  {
    type: 'list',
    ordered: false,
    items: [
      { spans: [{ text: 'Uno' }] },
      {
        spans: [{ text: 'Dos' }],
        children: [
          {
            type: 'list',
            ordered: true,
            items: [{ spans: [{ text: 'Dos punto uno' }] }],
          },
        ],
      },
    ],
  },
  { type: 'quote', spans: [{ text: 'Una cita' }], citation: 'Autor' },
  {
    type: 'code',
    language: 'ts',
    code: 'const a = 1;\nconst b = 2;',
    filename: 'ejemplo.ts',
    highlightLines: [2],
  },
  {
    type: 'image',
    src: '/images/arquitectura.png',
    alt: 'Diagrama de la arquitectura',
    width: 1_200,
    height: 800,
    caption: 'Una vista general',
  },
  {
    type: 'callout',
    variant: 'warning',
    title: [{ text: 'Ojo' }],
    spans: [{ text: 'Cuidado con esto.' }],
  },
];

function toEditable(content: unknown, version = RICH_CONTENT_SCHEMA_VERSION): EditableBlock[] {
  const result = editableBlocksFromContent(content, version);

  if (!result.ok) {
    throw new Error(result.message);
  }

  return result.blocks;
}

function replaceAt(blocks: EditableBlock[], index: number, block: EditableBlock): EditableBlock[] {
  return blocks.map((current, position) => (position === index ? block : current));
}

describe('conversión entre bloques y ProseMirror', () => {
  it('conserva marcas y enlaces al convertir un párrafo de ida y vuelta', () => {
    const spans = [
      { text: 'Hola ' },
      { text: 'mundo', marks: ['bold', 'italic'] as ('bold' | 'italic')[] },
      { text: ' enlace', href: 'https://example.com' },
    ];

    expect(docToParagraphSpans(spansToParagraphDoc(spans))).toEqual(spans);
  });

  it('convierte encabezados de nivel 2 y 3', () => {
    const doc = spansToHeadingDoc(3, [{ text: 'Subtítulo' }]);

    expect(doc.content?.[0]?.attrs).toEqual({ level: 3 });
    expect(docToParagraphSpans(doc)).toEqual([{ text: 'Subtítulo' }]);
  });

  it('convierte citas y conserva su texto', () => {
    expect(docToQuoteSpans(spansToQuoteDoc([{ text: 'Una cita' }]))).toEqual([
      { text: 'Una cita' },
    ]);
  });

  it('convierte listas anidadas ordenadas y desordenadas', () => {
    const list: ListBlock = {
      type: 'list',
      ordered: true,
      items: [
        { spans: [{ text: 'Uno' }] },
        {
          spans: [{ text: 'Dos' }],
          children: [
            {
              type: 'list',
              ordered: false,
              items: [{ spans: [{ text: 'Dos punto uno', marks: ['bold'] }] }],
            },
          ],
        },
      ],
    };

    expect(docToListBlock(listToDoc(list))).toEqual(list);
  });

  it('genera un párrafo vacío válido para ProseMirror', () => {
    expect(spansToParagraphDoc([])).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
  });
});

describe('estado editable del contenido', () => {
  it('lee v2 y recompone el mismo contenido canónico', () => {
    const blocks = toEditable(richContent);

    expect(blocks).toHaveLength(richContent.length);
    expect(serializeEditableBlocks(blocks).blocks).toEqual(richContent);
  });

  it('traduce documentos v1 para poder editarlos', () => {
    const legacy = [
      { type: 'paragraph', text: 'Un párrafo.' },
      { type: 'heading', level: 3, text: 'Un subtítulo' },
      { type: 'code', language: 'js', code: 'const a = 1;' },
      {
        type: 'image',
        src: '/images/foto.png',
        alt: 'Una foto',
        width: 640,
        height: 480,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Consejo',
        text: 'Hazlo así.',
      },
    ];

    const blocks = toEditable(legacy, LEGACY_CONTENT_SCHEMA_VERSION);

    expect(blocks.map((block) => block.kind)).toEqual([
      'paragraph',
      'heading',
      'code',
      'image',
      'callout',
    ]);
    expect(serializeEditableBlocks(blocks).blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Un párrafo.' }] },
      { type: 'heading', level: 3, spans: [{ text: 'Un subtítulo' }] },
      { type: 'code', language: 'js', code: 'const a = 1;' },
      {
        type: 'image',
        src: '/images/foto.png',
        alt: 'Una foto',
        width: 640,
        height: 480,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: [{ text: 'Consejo' }],
        spans: [{ text: 'Hazlo así.' }],
      },
    ]);
  });

  it('omite los párrafos vacíos al serializar', () => {
    const blocks: EditableBlock[] = [
      { id: 'block-0', kind: 'paragraph', spans: [{ text: '   ' }] },
      { id: 'block-1', kind: 'paragraph', spans: [{ text: 'Visible.' }] },
    ];

    expect(serializeEditableBlocks(blocks).blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Visible.' }] },
    ]);
  });

  it('permite guardar un borrador sin bloques', () => {
    expect(editableBlocksFromContent([], RICH_CONTENT_SCHEMA_VERSION)).toEqual({
      ok: true,
      blocks: [],
    });
    expect(validateEditableBlocks([])).toEqual({ ok: true, content: [], issues: [] });
  });

  it('conserva los bloques desconocidos sin intentar editarlos', () => {
    const blocks = toEditable([
      { type: 'video', provider: 'youtube', videoId: 'abc' },
    ]);

    expect(blocks[0]).toMatchObject({
      kind: 'unknown',
      blockType: 'video',
      raw: { type: 'video', provider: 'youtube', videoId: 'abc' },
    });
    expect(serializeEditableBlocks(blocks).blocks).toEqual([
      { type: 'video', provider: 'youtube', videoId: 'abc' },
    ]);
  });

  it('rechaza una versión de contenido desconocida', () => {
    const result = editableBlocksFromContent([], 99);

    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.message).toContain('99');
  });

  it('informa errores por bloque y por campo', () => {
    const blocks = toEditable(richContent);
    const code = blocks[4];

    if (code?.kind !== 'code') {
      throw new Error('El quinto bloque debería ser de código.');
    }

    const validation = validateEditableBlocks(replaceAt(blocks, 4, { ...code, code: '' }));

    expect(validation.ok).toBe(false);
    expect(validation.ok ? [] : validation.issues).toEqual([
      expect.objectContaining({ blockIndex: 4, field: 'code' }),
    ]);
  });

  it('rechaza líneas resaltadas que no existen en el código', () => {
    const blocks = toEditable([
      { type: 'code', language: 'text', code: 'uno\ndos' },
    ]);
    const code = blocks[0];

    if (code?.kind !== 'code') {
      throw new Error('El bloque debería ser de código.');
    }

    const validation = validateEditableBlocks(
      replaceAt(blocks, 0, { ...code, highlightLines: '5' }),
    );

    expect(validation.ok).toBe(false);
    expect(validation.ok ? [] : validation.issues[0]).toMatchObject({
      blockIndex: 0,
      field: 'highlightLines',
    });
  });

  it('rechaza imágenes sin dimensiones válidas', () => {
    const blocks = toEditable(richContent);
    const image = blocks[5];

    if (image?.kind !== 'image') {
      throw new Error('El sexto bloque debería ser una imagen.');
    }

    const validation = validateEditableBlocks(
      replaceAt(blocks, 5, { ...image, width: '0' }),
    );

    expect(validation.ok).toBe(false);
    expect(validation.ok ? [] : validation.issues[0]).toMatchObject({
      blockIndex: 5,
      field: 'width',
    });
  });

  it('rechaza enlaces con protocolos peligrosos', () => {
    const blocks: EditableBlock[] = [
      {
        id: 'block-0',
        kind: 'paragraph',
        spans: [{ text: 'Peligro', href: 'javascript:alert(1)' }],
      },
    ];

    const validation = validateEditableBlocks(blocks);

    expect(validation.ok).toBe(false);
    expect(validation.ok ? [] : validation.issues[0]).toMatchObject({
      blockIndex: 0,
      field: 'spans',
    });
  });

  it('omite el título vacío de un aviso', () => {
    const blocks: EditableBlock[] = [
      {
        id: 'block-0',
        kind: 'callout',
        variant: 'note',
        title: [],
        spans: [{ text: 'Solo texto.' }],
      },
    ];

    expect(validateEditableBlocks(blocks).content).toEqual([
      {
        type: 'callout',
        variant: 'note',
        spans: [{ text: 'Solo texto.' }],
      },
    ]);
  });
});

describe('normalización de enlaces del editor', () => {
  it('acepta rutas, anclas y URL con protocolo', () => {
    expect(normalizeLinkHref(' /blog ')).toBe('/blog');
    expect(normalizeLinkHref('#seccion')).toBe('#seccion');
    expect(normalizeLinkHref('https://example.com/a')).toBe('https://example.com/a');
    expect(normalizeLinkHref('mailto:hola@example.com')).toBe('mailto:hola@example.com');
  });

  it('añade https a un dominio suelto y rechaza lo peligroso', () => {
    expect(normalizeLinkHref('example.com')).toBe('https://example.com');
    expect(normalizeLinkHref('javascript:alert(1)')).toBeNull();
    expect(normalizeLinkHref('//cdn.example.com')).toBeNull();
  });
});

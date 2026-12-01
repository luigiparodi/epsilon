import { describe, expect, it } from 'vitest';
import {
  isKnownRichBlockType,
  parseRichContent,
  richContentSchema,
} from '@/modules/content/rich-blocks';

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
] as const;

describe('esquema de contenido enriquecido v2', () => {
  it('acepta todos los tipos de bloque con formato en línea', () => {
    expect(richContentSchema.parse(richContent)).toHaveLength(7);
  });

  it('acepta encabezados de nivel 2 y 3', () => {
    expect(
      richContentSchema.parse([
        { type: 'heading', level: 2, spans: [{ text: 'Dos' }] },
        { type: 'heading', level: 3, spans: [{ text: 'Tres' }] },
      ]),
    ).toHaveLength(2);
  });

  it('acepta listas anidadas ordenadas y desordenadas', () => {
    const parsed = richContentSchema.parse([richContent[2]]);

    expect(parsed[0]).toMatchObject({
      type: 'list',
      items: [{ spans: [{ text: 'Uno' }] }, { children: [{ type: 'list', ordered: true }] }],
    });
  });

  it('limita la profundidad de las listas anidadas', () => {
    const nestedList = (depth: number): unknown =>
      depth === 0
        ? {
            type: 'list',
            ordered: false,
            items: [{ spans: [{ text: 'Hoja' }] }],
          }
        : {
            type: 'list',
            ordered: false,
            items: [
              {
                spans: [{ text: `Nivel ${depth}` }],
                children: [nestedList(depth - 1)],
              },
            ],
          };

    expect(richContentSchema.safeParse([nestedList(3)]).success).toBe(true);
    expect(richContentSchema.safeParse([nestedList(4)]).success).toBe(false);
  });

  it('acepta código con archivo y líneas resaltadas', () => {
    const [block] = richContentSchema.parse([richContent[4]]);

    expect(block).toMatchObject({
      filename: 'ejemplo.ts',
      highlightLines: [2],
    });
  });

  it('rechaza una línea resaltada que no existe', () => {
    const result = richContentSchema.safeParse([
      {
        type: 'code',
        language: 'ts',
        code: 'una sola línea',
        highlightLines: [2],
      },
    ]);

    expect(result.success).toBe(false);
  });

  it('rechaza líneas resaltadas repetidas', () => {
    const result = richContentSchema.safeParse([
      {
        type: 'code',
        code: 'uno\ndos',
        highlightLines: [1, 1],
      },
    ]);

    expect(result.success).toBe(false);
  });

  it('usa note como variante de callout por defecto', () => {
    const [block] = richContentSchema.parse([
      { type: 'callout', spans: [{ text: 'Una nota.' }] },
    ]);

    expect(block).toMatchObject({ variant: 'note' });
  });

  it('rechaza marcas repetidas en un fragmento', () => {
    const result = richContentSchema.safeParse([
      {
        type: 'paragraph',
        spans: [{ text: 'Texto', marks: ['bold', 'bold'] }],
      },
    ]);

    expect(result.success).toBe(false);
  });

  it('rechaza enlaces peligrosos', () => {
    const result = richContentSchema.safeParse([
      {
        type: 'paragraph',
        spans: [{ text: 'Haz clic', href: 'javascript:alert(1)' }],
      },
    ]);

    expect(result.success).toBe(false);
  });

  it('rechaza imágenes sin alt o con dimensiones inválidas', () => {
    const base = { type: 'image', src: '/images/foto.png', width: 800, height: 600 };

    expect(richContentSchema.safeParse([{ ...base, alt: '   ' }]).success).toBe(false);
    expect(richContentSchema.safeParse([{ ...base, alt: 'Foto', width: 0 }]).success).toBe(false);
    expect(richContentSchema.safeParse([{ ...base, alt: 'Foto', height: -1 }]).success).toBe(false);
    expect(
      richContentSchema.safeParse([
        { ...base, src: 'javascript:alert(1)', alt: 'Foto' },
      ]).success,
    ).toBe(false);
  });

  it('rechaza encabezados fuera de los niveles 2 y 3', () => {
    for (const level of [1, 4, 6]) {
      expect(
        richContentSchema.safeParse([
          { type: 'heading', level, spans: [{ text: 'Título' }] },
        ]).success,
      ).toBe(false);
    }
  });

  it('rechaza variantes de callout desconocidas', () => {
    expect(
      richContentSchema.safeParse([
        { type: 'callout', variant: 'info', spans: [{ text: 'Texto' }] },
      ]).success,
    ).toBe(false);
  });

  it('rechaza un bloque de código vacío y enlaces demasiado largos', () => {
    expect(richContentSchema.safeParse([{ type: 'code', code: '' }]).success).toBe(false);
    expect(
      richContentSchema.safeParse([
        {
          type: 'paragraph',
          spans: [{ text: 'Enlace', href: `https://example.com/${'a'.repeat(2_100)}` }],
        },
      ]).success,
    ).toBe(false);
  });

  it('acepta enlaces relativos, anclas, correo y teléfono', () => {
    for (const href of ['/blog/entrada', '#seccion', 'mailto:hola@example.com', 'tel:+511234567']) {
      expect(
        richContentSchema.safeParse([
          { type: 'paragraph', spans: [{ text: 'Enlace', href }] },
        ]).success,
      ).toBe(true);
    }
  });

  it('rechaza un bloque sin texto real', () => {
    expect(richContentSchema.safeParse([{ type: 'paragraph', spans: [] }]).success).toBe(false);
    expect(
      richContentSchema.safeParse([
        { type: 'paragraph', spans: [{ text: '   ' }] },
      ]).success,
    ).toBe(false);
  });

  it('conserva un bloque desconocido con todos sus campos', () => {
    const unknown = {
      type: 'video',
      provider: 'youtube',
      videoId: 'abc123',
      caption: 'Una demostración',
    };

    expect(richContentSchema.parse([unknown])[0]).toEqual(unknown);
  });

  it('informa los tipos desconocidos al validar el contenido', () => {
    const result = parseRichContent([
      { type: 'paragraph', spans: [{ text: 'Hola.' }] },
      { type: 'video', src: 'https://example.com/video.mp4' },
    ]);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.unknownTypes).toEqual(['video']);
    }
  });

  it('distingue los tipos conocidos de los desconocidos', () => {
    expect(isKnownRichBlockType('list')).toBe(true);
    expect(isKnownRichBlockType('video')).toBe(false);
  });
});

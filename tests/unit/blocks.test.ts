import { describe, expect, it } from 'vitest';
import {
  blockSchema,
  contentSchema,
  isKnownBlockType,
  isSafeImageSrc,
  parseContent,
} from '@/modules/content/blocks';

const validImage = {
  type: 'image',
  src: '/images/arquitectura.png',
  alt: 'Diagrama de la arquitectura',
  width: 1_200,
  height: 800,
};

describe('esquema de bloques', () => {
  it('acepta párrafos y encabezados de nivel 2 y 3', () => {
    expect(
      contentSchema.parse([
        { type: 'paragraph', text: 'Un párrafo.' },
        { type: 'heading', level: 2, text: 'Sección' },
        { type: 'heading', level: 3, text: 'Subsección' },
      ]),
    ).toHaveLength(3);
  });

  it('acepta código con lenguaje por defecto y sin él', () => {
    const [withLanguage, withoutLanguage] = contentSchema.parse([
      { type: 'code', language: 'ts', code: 'const x = 1;' },
      { type: 'code', code: 'console.log(1);' },
    ]);

    expect(withLanguage).toMatchObject({ language: 'ts' });
    expect(withoutLanguage).toMatchObject({ language: 'text' });
  });

  it('acepta una imagen con texto alternativo y dimensiones', () => {
    expect(contentSchema.parse([validImage])[0]).toEqual(validImage);
  });

  it('acepta un callout con variante por defecto', () => {
    const [callout] = contentSchema.parse([{ type: 'callout', text: 'Ten en cuenta esto.' }]);

    expect(callout).toMatchObject({ variant: 'note' });
  });

  it('rechaza un encabezado de nivel no permitido', () => {
    const result = contentSchema.safeParse([{ type: 'heading', level: 1, text: 'Título' }]);

    expect(result.success).toBe(false);
  });

  it('rechaza una imagen sin texto alternativo', () => {
    const withoutAlt = {
      type: validImage.type,
      src: validImage.src,
      width: validImage.width,
      height: validImage.height,
    };

    expect(contentSchema.safeParse([withoutAlt]).success).toBe(false);
  });

  it('rechaza una imagen sin dimensiones o con dimensiones inválidas', () => {
    expect(contentSchema.safeParse([{ ...validImage, width: 0 }]).success).toBe(false);
    expect(contentSchema.safeParse([{ ...validImage, height: -1 }]).success).toBe(false);
    expect(contentSchema.safeParse([{ ...validImage, width: 1.5 }]).success).toBe(false);
  });

  it('rechaza imágenes con protocolos peligrosos', () => {
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false);
    expect(isSafeImageSrc('data:image/png;base64,AAAA')).toBe(false);
    expect(isSafeImageSrc('//cdn.example.com/a.png')).toBe(false);
    expect(isSafeImageSrc('https://cdn.example.com/a.png')).toBe(true);
    expect(isSafeImageSrc('/images/a.png')).toBe(true);
  });

  it('rechaza un cuerpo vacío', () => {
    expect(contentSchema.safeParse([]).success).toBe(false);
  });

  it('rechaza un párrafo sin texto', () => {
    expect(contentSchema.safeParse([{ type: 'paragraph' }]).success).toBe(false);
    expect(contentSchema.safeParse([{ type: 'paragraph', text: '   ' }]).success).toBe(false);
  });

  it('conserva un bloque desconocido con todos sus campos', () => {
    const unknown = {
      type: 'video',
      provider: 'youtube',
      videoId: 'abc123',
      caption: 'Una demostración',
    };

    const [block] = contentSchema.parse([unknown]);

    expect(block).toEqual(unknown);
  });

  it('informa los tipos desconocidos al validar el contenido', () => {
    const result = parseContent([
      { type: 'paragraph', text: 'Hola.' },
      { type: 'video', src: 'https://example.com/video.mp4' },
    ]);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.unknownTypes).toEqual(['video']);
    }
  });

  it('distingue los tipos conocidos de los desconocidos', () => {
    expect(isKnownBlockType('paragraph')).toBe(true);
    expect(isKnownBlockType('video')).toBe(false);
  });

  it('acepta un bloque individual a través de blockSchema', () => {
    expect(blockSchema.parse({ type: 'paragraph', text: 'Suelto.' })).toEqual({
      type: 'paragraph',
      text: 'Suelto.',
    });
  });
});

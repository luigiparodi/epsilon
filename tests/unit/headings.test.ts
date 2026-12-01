import { describe, expect, it } from 'vitest';
import {
  createHeadingIdGenerator,
  inlineText,
  slugifyHeading,
} from '@/modules/content/headings';

describe('identificadores de encabezado', () => {
  it('normaliza acentos, mayúsculas y signos', () => {
    expect(slugifyHeading('¿Qué es Epsilon?')).toBe('que-es-epsilon');
    expect(slugifyHeading('Diseño de producto')).toBe('diseno-de-producto');
  });

  it('usa una base cuando el texto no deja caracteres', () => {
    expect(slugifyHeading('¿¡!?')).toBe('seccion');
  });

  it('desambigua encabezados repetidos en orden', () => {
    const nextId = createHeadingIdGenerator();

    expect(nextId('Introducción')).toBe('introduccion');
    expect(nextId('Introducción')).toBe('introduccion-2');
    expect(nextId('Otra sección')).toBe('otra-seccion');
    expect(nextId('Introducción')).toBe('introduccion-3');
  });

  it('extrae el texto de los fragmentos en línea', () => {
    expect(
      inlineText([
        { text: 'Hola ', marks: ['bold'] },
        { text: 'mundo', href: '/blog' },
      ]),
    ).toBe('Hola mundo');
  });
});

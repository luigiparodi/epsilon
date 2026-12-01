import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CalloutBlockView,
  HeadingBlockView,
  ImageBlockView,
  InlineText,
  ListBlockView,
  ParagraphBlockView,
  QuoteBlockView,
} from '@/components/content-blocks';
import type { KnownRichBlock, ListBlock } from '@/modules/content/rich-blocks';

type BlockOf<T extends KnownRichBlock['type']> = Extract<KnownRichBlock, { type: T }>;

function render(element: Parameters<typeof renderToStaticMarkup>[0]): string {
  return renderToStaticMarkup(element);
}

describe('renderizador de bloques', () => {
  it('renderiza formato en línea y enlaces', () => {
    const html = render(
      createElement(InlineText, {
        spans: [
          { text: 'Texto ' },
          { text: 'fuerte', marks: ['bold'] },
          { text: ' y ' },
          { text: 'suave', marks: ['italic'] },
          { text: ' con ' },
          { text: 'código', marks: ['code'] },
          { text: ' y ' },
          { text: 'enlace', href: '/blog/otra' },
        ],
      }),
    );

    expect(html).toContain('<strong>fuerte</strong>');
    expect(html).toContain('<em>suave</em>');
    expect(html).toContain('<code');
    expect(html).toContain('href="/blog/otra"');
  });

  it('renderiza un párrafo con sus fragmentos', () => {
    const html = render(
      createElement(ParagraphBlockView, {
        block: {
          type: 'paragraph',
          spans: [{ text: 'Hola ' }, { text: 'mundo', marks: ['bold'] }],
        } satisfies BlockOf<'paragraph'>,
      }),
    );

    expect(html).toContain('<p');
    expect(html).toContain('Hola <strong>mundo</strong>');
  });

  it('renderiza encabezados con el id recibido', () => {
    const html = render(
      createElement(HeadingBlockView, {
        id: 'que-es-epsilon',
        block: {
          type: 'heading',
          level: 2,
          spans: [{ text: '¿Qué es Epsilon?' }],
        } satisfies BlockOf<'heading'>,
      }),
    );

    expect(html).toContain('id="que-es-epsilon"');
    expect(html).toContain('¿Qué es Epsilon?');
  });

  it('renderiza listas ordenadas, desordenadas y anidadas', () => {
    const block: ListBlock = {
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
    };

    const html = render(createElement(ListBlockView, { block }));

    expect(html).toContain('<ul');
    expect(html).toContain('<ol');
    expect(html).toContain('Dos punto uno');
  });

  it('renderiza una cita con su autor', () => {
    const html = render(
      createElement(QuoteBlockView, {
        block: {
          type: 'quote',
          spans: [{ text: 'Una cita.' }],
          citation: 'Autor',
        } satisfies BlockOf<'quote'>,
      }),
    );

    expect(html).toContain('<blockquote');
    expect(html).toContain('Una cita.');
    expect(html).toContain('— Autor');
  });

  it('renderiza callouts con etiqueta visible y rol semántico', () => {
    const html = render(
      createElement(CalloutBlockView, {
        block: {
          type: 'callout',
          variant: 'warning',
          title: [{ text: 'Ojo' }],
          spans: [{ text: 'Cuidado con esto.' }],
        } satisfies BlockOf<'callout'>,
      }),
    );

    expect(html).toContain('role="note"');
    expect(html).toContain('aria-label="Advertencia: Ojo"');
    expect(html).toContain('Advertencia');
    expect(html).toContain('Cuidado con esto.');
  });

  it('renderiza imágenes con alt y dimensiones', () => {
    const html = render(
      createElement(ImageBlockView, {
        block: {
          type: 'image',
          src: '/images/arquitectura.svg',
          alt: 'Diagrama de la arquitectura',
          width: 1200,
          height: 720,
          caption: 'Una vista general',
        } satisfies BlockOf<'image'>,
      }),
    );

    expect(html).toContain('alt="Diagrama de la arquitectura"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="720"');
    expect(html).toContain('Una vista general');
  });
});

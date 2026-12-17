import { toRenderableDocument } from './document.ts';
import { isKnownRichBlock, type RichBlock, type RichContent } from './rich-blocks.ts';

export const SEARCH_QUERY_MIN_LENGTH = 2;
export const SEARCH_QUERY_MAX_LENGTH = 100;
export const SEARCH_TEXT_MAX_LENGTH = 20_000;

function spansToText(spans: readonly { text: string }[]): string {
  return spans.map((span) => span.text).join('');
}

function listToText(block: Extract<RichContent[number], { type: 'list' }>): string {
  const lines: string[] = [];

  for (const item of block.items) {
    lines.push(spansToText(item.spans));

    for (const child of item.children ?? []) {
      lines.push(listToText(child));
    }
  }

  return lines.join('\n');
}

/**
 * Texto plano del cuerpo para el índice de búsqueda. Reutiliza el lector de
 * documentos para entender tanto el esquema heredado como el enriquecido. Los
 * bloques de código se omiten a propósito: su sintaxis ensucia la relevancia y
 * el título del bloque no aporta texto de lectura.
 */
export function plainTextFromDocument(content: unknown, version: number): string {
  const { blocks } = toRenderableDocument(content, version);
  const parts: string[] = [];

  for (const block of blocks as RichBlock[]) {
    if (!isKnownRichBlock(block)) {
      continue;
    }

    switch (block.type) {
      case 'paragraph':
      case 'heading':
        parts.push(spansToText(block.spans));
        break;
      case 'quote':
        parts.push(spansToText(block.spans));
        if (block.citation) {
          parts.push(block.citation);
        }
        break;
      case 'callout':
        if (block.title) {
          parts.push(spansToText(block.title));
        }
        parts.push(spansToText(block.spans));
        break;
      case 'list':
        parts.push(listToText(block));
        break;
      case 'image':
        parts.push(block.alt);
        break;
      case 'code':
        break;
    }
  }

  return parts
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .slice(0, SEARCH_TEXT_MAX_LENGTH);
}

/** El texto indexable de una entrada se reconstruye siempre desde sus bloques. */
export function buildSearchText(post: { content: unknown; contentSchemaVersion: number }): string {
  return plainTextFromDocument(post.content, post.contentSchemaVersion);
}

export type SearchQueryParse =
  | { ok: true; query: string }
  | { ok: false; reason: 'too_short' | 'too_long' };

/**
 * Normaliza el término de búsqueda. Menos de dos caracteres no consulta la
 * base y una consulta desmedida se rechaza para no castigar el índice.
 */
export function parseSearchQuery(input: string | string[] | undefined): SearchQueryParse {
  const raw = Array.isArray(input) ? input[0] : input;
  const query = (raw ?? '').trim().replace(/\s+/g, ' ');

  if (query.length < SEARCH_QUERY_MIN_LENGTH) {
    return { ok: false, reason: 'too_short' };
  }

  if (query.length > SEARCH_QUERY_MAX_LENGTH) {
    return { ok: false, reason: 'too_long' };
  }

  return { ok: true, query };
}

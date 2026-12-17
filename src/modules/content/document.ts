import {
  LEGACY_CONTENT_SCHEMA_VERSION,
  isKnownBlockType,
  parseContent,
  type ContentBlock,
} from './blocks.ts';
import {
  RICH_CONTENT_SCHEMA_VERSION,
  parseRichContent,
  type RichBlock,
  type RichContent,
} from './rich-blocks.ts';
import type { ZodIssue } from 'zod';

export interface RenderableDocument {
  /** Bloques listos para el renderizador; vacío si el contenido no es válido. */
  blocks: RichContent;
  /** Advertencias para el registro del servidor; nunca se muestran al lector. */
  warnings: string[];
  /** Falso cuando la versión del documento no la entiende esta aplicación. */
  supported: boolean;
}

function formatIssue(issue: ZodIssue): string {
  const path = issue.path.map((segment) => String(segment)).join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

/**
 * Traduce los bloques v1 al modelo enriquecido. El texto plano se convierte en
 * un único fragmento sin marcas; el resto de campos ya coincide.
 */
export function legacyBlockToRich(block: ContentBlock): RichBlock {
  if (!isKnownBlockType(block.type)) {
    return block as unknown as RichBlock;
  }

  switch (block.type) {
    case 'paragraph':
      return { type: 'paragraph', spans: [{ text: block.text }] };
    case 'heading':
      return { type: 'heading', level: block.level, spans: [{ text: block.text }] };
    case 'code':
      return { type: 'code', language: block.language, code: block.code };
    case 'image':
      return {
        type: 'image',
        src: block.src,
        alt: block.alt,
        width: block.width,
        height: block.height,
        ...(block.caption ? { caption: block.caption } : {}),
      };
    case 'callout':
      return {
        type: 'callout',
        variant: block.variant,
        ...(block.title ? { title: [{ text: block.title }] } : {}),
        spans: [{ text: block.text }],
      };
  }
}

function parseRichDocument(content: unknown): RenderableDocument {
  const result = parseRichContent(content);

  if (!result.ok) {
    return {
      blocks: [],
      supported: true,
      warnings: result.issues.map((issue) => `Contenido inválido: ${formatIssue(issue)}`),
    };
  }

  return {
    blocks: result.blocks,
    supported: true,
    warnings: result.unknownTypes.map(
      (type) => `Bloque desconocido omitido en el render: "${type}".`,
    ),
  };
}

function parseLegacyDocument(content: unknown): RenderableDocument {
  const result = parseContent(content);

  if (!result.ok) {
    return {
      blocks: [],
      supported: true,
      warnings: result.issues.map((issue) => `Contenido inválido: ${formatIssue(issue)}`),
    };
  }

  return {
    blocks: result.blocks.map(legacyBlockToRich),
    supported: true,
    warnings: result.unknownTypes.map(
      (type) => `Bloque desconocido omitido en el render: "${type}".`,
    ),
  };
}

/**
 * Elige el esquema por `contentSchemaVersion` y devuelve un documento listo
 * para renderizar. Una versión desconocida no rompe la página: se informa y se
 * deja el cuerpo vacío.
 */
export function toRenderableDocument(content: unknown, version: number): RenderableDocument {
  if (version === RICH_CONTENT_SCHEMA_VERSION) {
    return parseRichDocument(content);
  }

  if (version === LEGACY_CONTENT_SCHEMA_VERSION) {
    return parseLegacyDocument(content);
  }

  return {
    blocks: [],
    supported: false,
    warnings: [
      `Versión de esquema de contenido no soportada: ${String(version)}. ` +
        'Actualiza la aplicación para renderizar esta entrada.',
    ],
  };
}

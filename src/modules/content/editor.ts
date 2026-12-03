import {
  LEGACY_CONTENT_SCHEMA_VERSION,
  parseContent,
  type ContentBlock,
} from './blocks';
import { legacyBlockToRich } from './document';
import {
  RICH_CONTENT_SCHEMA_VERSION,
  isKnownRichBlock,
  isKnownRichBlockType,
  listBlockSchema,
  parseRichContent,
  richCalloutBlockSchema,
  richCodeBlockSchema,
  richContentSchema,
  richHeadingBlockSchema,
  richImageBlockSchema,
  richParagraphBlockSchema,
  richQuoteBlockSchema,
  richUnknownBlockSchema,
  type ListBlock,
  type ListItem,
  type RichBlock,
  type TextSpan,
} from './rich-blocks';

/**
 * Esquema por tipo de bloque. Validar cada bloque por separado permite señalar
 * el campo exacto que falla; la unión global de Zod pierde esa precisión.
 */
const BLOCK_SCHEMAS = {
  paragraph: richParagraphBlockSchema,
  heading: richHeadingBlockSchema,
  quote: richQuoteBlockSchema,
  list: listBlockSchema,
  code: richCodeBlockSchema,
  image: richImageBlockSchema,
  callout: richCalloutBlockSchema,
} as const;

export type CalloutVariant = 'note' | 'tip' | 'warning' | 'danger';

type EditableBase = { id: string };

export type EditableBlock =
  | (EditableBase & { kind: 'paragraph'; spans: TextSpan[] })
  | (EditableBase & { kind: 'heading'; level: 2 | 3; spans: TextSpan[] })
  | (EditableBase & { kind: 'list'; ordered: boolean; items: ListItem[] })
  | (EditableBase & { kind: 'quote'; spans: TextSpan[]; citation: string })
  | (EditableBase & {
      kind: 'code';
      language: string;
      filename: string;
      highlightLines: string;
      code: string;
    })
  | (EditableBase & {
      kind: 'image';
      src: string;
      alt: string;
      width: string;
      height: string;
      caption: string;
    })
  | (EditableBase & {
      kind: 'callout';
      variant: CalloutVariant;
      title: TextSpan[];
      spans: TextSpan[];
    })
  | (EditableBase & {
      kind: 'unknown';
      blockType: string;
      raw: Record<string, unknown>;
    });

export type EditableBlockKind = EditableBlock['kind'];

export interface ProseMirrorMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface ProseMirrorNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  text?: string;
  marks?: ProseMirrorMark[];
}

export interface ProseMirrorDoc {
  type: 'doc';
  content?: ProseMirrorNode[];
}

const INLINE_MARKS = ['bold', 'italic', 'strike', 'code'] as const;
type InlineMark = (typeof INLINE_MARKS)[number];
const INLINE_MARK_SET: ReadonlySet<string> = new Set(INLINE_MARKS);

function isInlineMark(value: string): value is InlineMark {
  return INLINE_MARK_SET.has(value);
}

export function isInlineEmpty(spans: TextSpan[]): boolean {
  return spans.every((span) => span.text.trim().length === 0);
}

function spanMarks(span: TextSpan): string {
  return [...(span.marks ?? [])].sort().join(',');
}

function pushSpan(spans: TextSpan[], span: TextSpan): void {
  if (span.text.length === 0) {
    return;
  }

  const last = spans.at(-1);

  if (
    last &&
    spanMarks(last) === spanMarks(span) &&
    (last.href ?? '') === (span.href ?? '')
  ) {
    last.text += span.text;
    return;
  }

  spans.push({ ...span });
}

/** Convierte fragmentos canónicos en nodos en línea de ProseMirror. */
export function spansToNodes(spans: TextSpan[]): ProseMirrorNode[] {
  return spans
    .filter((span) => span.text.length > 0)
    .map((span) => {
      const marks: ProseMirrorMark[] = [];

      for (const mark of span.marks ?? []) {
        if (INLINE_MARK_SET.has(mark)) {
          marks.push({ type: mark });
        }
      }

      if (span.href) {
        marks.push({ type: 'link', attrs: { href: span.href } });
      }

      return {
        type: 'text',
        text: span.text,
        ...(marks.length > 0 ? { marks } : {}),
      };
    });
}

/** Convierte nodos en línea de ProseMirror en fragmentos canónicos. */
export function nodesToSpans(nodes: ProseMirrorNode[] | undefined): TextSpan[] {
  const spans: TextSpan[] = [];

  for (const node of nodes ?? []) {
    if (node.type === 'text' && node.text) {
      const marks = (node.marks ?? [])
        .map((mark) => mark.type)
        .filter(isInlineMark);
      const href = node.marks?.find((mark) => mark.type === 'link')?.attrs?.href;

      pushSpan(spans, {
        text: node.text,
        ...(marks.length > 0 ? { marks } : {}),
        ...(typeof href === 'string' && href.length > 0 ? { href } : {}),
      });
      continue;
    }

    if (node.type === 'hardBreak') {
      pushSpan(spans, { text: ' ' });
      continue;
    }

    if (node.content) {
      for (const span of nodesToSpans(node.content)) {
        pushSpan(spans, span);
      }
    }
  }

  return spans;
}

function paragraphDoc(spans: TextSpan[]): ProseMirrorDoc {
  const content = spansToNodes(spans);
  return {
    type: 'doc',
    content: [{ type: 'paragraph', ...(content.length > 0 ? { content } : {}) }],
  };
}

export function spansToParagraphDoc(spans: TextSpan[]): ProseMirrorDoc {
  return paragraphDoc(spans);
}

export function spansToHeadingDoc(level: 2 | 3, spans: TextSpan[]): ProseMirrorDoc {
  const content = spansToNodes(spans);
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level },
        ...(content.length > 0 ? { content } : {}),
      },
    ],
  };
}

export function spansToQuoteDoc(spans: TextSpan[]): ProseMirrorDoc {
  const content = spansToNodes(spans);
  return {
    type: 'doc',
    content: [
      {
        type: 'blockquote',
        content: [
          { type: 'paragraph', ...(content.length > 0 ? { content } : {}) },
        ],
      },
    ],
  };
}

function listItemsToNodes(items: ListItem[]): ProseMirrorNode[] {
  return items.map((item) => {
    const paragraph: ProseMirrorNode = {
      type: 'paragraph',
      ...(item.spans.length > 0 ? { content: spansToNodes(item.spans) } : {}),
    };

    return {
      type: 'listItem',
      content: [paragraph, ...(item.children ?? []).map(listToNode)],
    };
  });
}

function listToNode(block: ListBlock): ProseMirrorNode {
  return {
    type: block.ordered ? 'orderedList' : 'bulletList',
    content: listItemsToNodes(block.items),
  };
}

export function listToDoc(block: ListBlock): ProseMirrorDoc {
  return { type: 'doc', content: [listToNode(block)] };
}

export function docToSpans(doc: ProseMirrorDoc): TextSpan[] {
  return nodesToSpans(doc.content);
}

function findNode(doc: ProseMirrorDoc, types: ReadonlySet<string>): ProseMirrorNode | null {
  for (const node of doc.content ?? []) {
    if (types.has(node.type)) {
      return node;
    }

    if (node.content) {
      const found = findNode({ type: 'doc', content: node.content }, types);

      if (found) {
        return found;
      }
    }
  }

  return null;
}

export function docToHeadingSpans(doc: ProseMirrorDoc): TextSpan[] {
  return docToSpans(doc);
}

export function docToParagraphSpans(doc: ProseMirrorDoc): TextSpan[] {
  return docToSpans(doc);
}

export function docToQuoteSpans(doc: ProseMirrorDoc): TextSpan[] {
  const quote = findNode(doc, new Set(['blockquote']));
  const paragraphs = (quote?.content ?? []).filter((node) => node.type === 'paragraph');
  const spans: TextSpan[] = [];

  paragraphs.forEach((paragraph, index) => {
    if (index > 0 && spans.length > 0) {
      pushSpan(spans, { text: ' ' });
    }

    for (const span of nodesToSpans(paragraph.content)) {
      pushSpan(spans, span);
    }
  });

  return spans;
}

function listItemFromNode(node: ProseMirrorNode): ListItem {
  const paragraphs = (node.content ?? []).filter((child) => child.type === 'paragraph');
  const spans: TextSpan[] = [];

  paragraphs.forEach((paragraph, index) => {
    if (index > 0 && spans.length > 0) {
      pushSpan(spans, { text: ' ' });
    }

    for (const span of nodesToSpans(paragraph.content)) {
      pushSpan(spans, span);
    }
  });

  const children = (node.content ?? [])
    .filter((child) => child.type === 'bulletList' || child.type === 'orderedList')
    .map(listBlockFromNode);

  return {
    spans,
    ...(children.length > 0 ? { children } : {}),
  };
}

function listBlockFromNode(node: ProseMirrorNode): ListBlock {
  return {
    type: 'list',
    ordered: node.type === 'orderedList',
    items: (node.content ?? []).map(listItemFromNode),
  };
}

export function docToListBlock(doc: ProseMirrorDoc, ordered = false): ListBlock | null {
  const list = findNode(doc, new Set(['bulletList', 'orderedList']));

  if (list) {
    return listBlockFromNode(list);
  }

  // Si el usuario deshace la lista, conservamos el texto como elementos para no
  // perder la edición al guardar.
  const paragraphs = (doc.content ?? []).filter((node) => node.type === 'paragraph');

  if (paragraphs.length === 0) {
    return null;
  }

  return {
    type: 'list',
    ordered,
    items: paragraphs.map((paragraph) => ({
      spans: nodesToSpans(paragraph.content),
    })),
  };
}

function editableFromRichBlock(block: RichBlock, id: string): EditableBlock {
  if (!isKnownRichBlock(block)) {
    return {
      id,
      kind: 'unknown',
      blockType: block.type,
      raw: block as unknown as Record<string, unknown>,
    };
  }

  switch (block.type) {
    case 'paragraph':
      return { id, kind: 'paragraph', spans: block.spans };
    case 'heading':
      return { id, kind: 'heading', level: block.level, spans: block.spans };
    case 'list':
      return { id, kind: 'list', ordered: block.ordered, items: block.items };
    case 'quote':
      return { id, kind: 'quote', spans: block.spans, citation: block.citation ?? '' };
    case 'code':
      return {
        id,
        kind: 'code',
        language: block.language,
        filename: block.filename ?? '',
        highlightLines: (block.highlightLines ?? []).join(', '),
        code: block.code,
      };
    case 'image':
      return {
        id,
        kind: 'image',
        src: block.src,
        alt: block.alt,
        width: String(block.width),
        height: String(block.height),
        caption: block.caption ?? '',
      };
    case 'callout':
      return {
        id,
        kind: 'callout',
        variant: block.variant,
        title: block.title ?? [],
        spans: block.spans,
      };
  }
}

export type EditableContentResult =
  | { ok: true; blocks: EditableBlock[] }
  | { ok: false; message: string };

/**
 * Prepara el contenido guardado para el editor. Los documentos v1 se traducen
 * al modelo enriquecido sin reescribir la base hasta que el editor guarde.
 */
export function editableBlocksFromContent(
  content: unknown,
  version: number,
): EditableContentResult {
  if (version !== LEGACY_CONTENT_SCHEMA_VERSION && version !== RICH_CONTENT_SCHEMA_VERSION) {
    return {
      ok: false,
      message: `La versión de contenido v${String(version)} no se puede editar con esta aplicación.`,
    };
  }

  if (!Array.isArray(content)) {
    return { ok: false, message: 'El contenido guardado no tiene el formato esperado.' };
  }

  if (content.length === 0) {
    return { ok: true, blocks: [] };
  }

  if (version === LEGACY_CONTENT_SCHEMA_VERSION) {
    const parsed = parseContent(content);

    if (!parsed.ok) {
      return { ok: false, message: 'El contenido guardado no se pudo validar.' };
    }

    return {
      ok: true,
      blocks: parsed.blocks.map((block: ContentBlock, index) =>
        editableFromRichBlock(legacyBlockToRich(block), `block-${index}`),
      ),
    };
  }

  const parsed = parseRichContent(content);

  if (!parsed.ok) {
    return { ok: false, message: 'El contenido guardado no se pudo validar.' };
  }

  return {
    ok: true,
    blocks: parsed.blocks.map((block, index) => editableFromRichBlock(block, `block-${index}`)),
  };
}

function optionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parsePositiveInteger(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function parseHighlightLines(value: string): number[] | undefined {
  const lines = value
    .split(/[\s,;]+/)
    .filter((token) => token.length > 0)
    .map(Number)
    .filter((line) => Number.isInteger(line) && line > 0);

  return lines.length > 0 ? [...new Set(lines)] : undefined;
}

function editableToCanonical(block: EditableBlock): unknown {
  switch (block.kind) {
    case 'paragraph':
      return { type: 'paragraph', spans: block.spans };
    case 'heading':
      return { type: 'heading', level: block.level, spans: block.spans };
    case 'list':
      return {
        type: 'list',
        ordered: block.ordered,
        items: block.items,
      };
    case 'quote':
      return {
        type: 'quote',
        spans: block.spans,
        ...(optionalText(block.citation) ? { citation: block.citation.trim() } : {}),
      };
    case 'code':
      return {
        type: 'code',
        language: block.language.trim(),
        code: block.code,
        ...(optionalText(block.filename) ? { filename: block.filename.trim() } : {}),
        ...(parseHighlightLines(block.highlightLines)
          ? { highlightLines: parseHighlightLines(block.highlightLines) }
          : {}),
      };
    case 'image':
      return {
        type: 'image',
        src: block.src.trim(),
        alt: block.alt.trim(),
        width: parsePositiveInteger(block.width),
        height: parsePositiveInteger(block.height),
        ...(optionalText(block.caption) ? { caption: block.caption.trim() } : {}),
      };
    case 'callout':
      return {
        type: 'callout',
        variant: block.variant,
        ...(isInlineEmpty(block.title) ? {} : { title: block.title }),
        spans: block.spans,
      };
    case 'unknown':
      return block.raw;
  }
}

export interface SerializedEditableBlocks {
  blocks: unknown[];
  /** Índice del bloque editable que originó cada bloque canónico. */
  sourceIndexes: number[];
}

/**
 * Convierte el estado del editor a bloques canónicos. Los párrafos vacíos son
 * andamios visuales y no se guardan.
 */
export function serializeEditableBlocks(blocks: EditableBlock[]): SerializedEditableBlocks {
  const serialized: unknown[] = [];
  const sourceIndexes: number[] = [];

  blocks.forEach((block, index) => {
    if (block.kind === 'paragraph' && isInlineEmpty(block.spans)) {
      return;
    }

    serialized.push(editableToCanonical(block));
    sourceIndexes.push(index);
  });

  return { blocks: serialized, sourceIndexes };
}

export interface BlockIssue {
  /** Índice del bloque editable; -1 cuando el error es del documento. */
  blockIndex: number;
  field?: string;
  message: string;
}

export interface ContentEditorState {
  formError?: string;
  blockErrors?: BlockIssue[];
}

export type EditableValidation =
  | { ok: true; content: unknown[]; issues: [] }
  | { ok: false; content: unknown[]; issues: BlockIssue[] };

/** Valida el estado del editor con el mismo esquema que usa el servidor. */
export function validateEditableBlocks(blocks: EditableBlock[]): EditableValidation {
  const { blocks: content, sourceIndexes } = serializeEditableBlocks(blocks);

  // Un borrador puede guardarse sin bloques; la exigencia de contenido se
  // aplica al publicar, no al editar.
  if (content.length === 0) {
    return { ok: true, content, issues: [] };
  }

  const issues: BlockIssue[] = [];

  content.forEach((block, canonicalIndex) => {
    const type =
      typeof block === 'object' && block !== null && 'type' in block
        ? (block as { type?: unknown }).type
        : undefined;
    const schema =
      typeof type === 'string' && isKnownRichBlockType(type)
        ? BLOCK_SCHEMAS[type]
        : richUnknownBlockSchema;
    const result = schema.safeParse(block);

    if (result.success) {
      return;
    }

    for (const issue of result.error.issues) {
      issues.push({
        blockIndex: sourceIndexes[canonicalIndex] ?? -1,
        ...(typeof issue.path[0] === 'string' ? { field: issue.path[0] } : {}),
        message: issue.message,
      });
    }
  });

  // La validación por bloque no cubre las reglas entre campos, como que una
  // línea resaltada exista dentro del código.
  if (issues.length === 0) {
    const parsed = richContentSchema.safeParse(content);

    if (parsed.success) {
      return { ok: true, content: parsed.data, issues: [] };
    }

    for (const issue of parsed.error.issues) {
      const canonicalIndex = typeof issue.path[0] === 'number' ? issue.path[0] : -1;

      issues.push({
        blockIndex: canonicalIndex >= 0 ? (sourceIndexes[canonicalIndex] ?? -1) : -1,
        ...(typeof issue.path[1] === 'string' ? { field: issue.path[1] } : {}),
        message: issue.message,
      });
    }
  }

  return { ok: false, content, issues };
}

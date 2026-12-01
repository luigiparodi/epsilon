import { z } from 'zod';
import { isSafeImageSrc, isSafeLinkHref } from './url-safety.ts';

/**
 * Versión enriquecida del contenido: formato en línea, listas, citas y código
 * con metadatos. La v1 se conserva para leer el contenido anterior.
 */
export const RICH_CONTENT_SCHEMA_VERSION = 2;

const MAX_SPAN_LENGTH = 20_000;
const MAX_CODE_LENGTH = 100_000;
const MAX_LANGUAGE_LENGTH = 40;
const MAX_FILENAME_LENGTH = 200;
const MAX_IMAGE_SRC_LENGTH = 2_048;
const MAX_ALT_LENGTH = 400;
const MAX_CAPTION_LENGTH = 400;
const MAX_LINK_LENGTH = 2_048;
const MAX_BLOCKS = 1_000;
const MAX_LIST_ITEMS = 200;

const spanTextSchema = z
  .string()
  .min(1, 'El texto no puede estar vacío.')
  .max(MAX_SPAN_LENGTH, 'El texto es demasiado largo.');

const inlineMarkSchema = z.enum(['bold', 'italic', 'strike', 'code']);

export const textSpanSchema = z
  .object({
    text: spanTextSchema,
    marks: z.array(inlineMarkSchema).max(4).optional(),
    href: z
      .string()
      .trim()
      .min(1, 'El enlace no puede estar vacío.')
      .max(MAX_LINK_LENGTH, 'El enlace es demasiado largo.')
      .refine(isSafeLinkHref, 'El enlace debe ser relativo, http/https, mailto o tel.')
      .optional(),
  })
  .refine(
    (span) => {
      const marks = span.marks ?? [];
      return new Set(marks).size === marks.length;
    },
    { message: 'Las marcas no pueden repetirse.', path: ['marks'] },
  );

export const inlineContentSchema = z
  .array(textSpanSchema)
  .min(1, 'El bloque necesita texto.')
  .max(500, 'El bloque tiene demasiados fragmentos.')
  .refine(
    (spans) => spans.some((span) => span.text.trim().length > 0),
    'El bloque no puede estar vacío.',
  );

export type TextSpan = z.infer<typeof textSpanSchema>;
export type InlineContent = z.infer<typeof inlineContentSchema>;

export const richParagraphBlockSchema = z.object({
  type: z.literal('paragraph'),
  spans: inlineContentSchema,
});

export const richHeadingBlockSchema = z.object({
  type: z.literal('heading'),
  level: z.union([z.literal(2), z.literal(3)]),
  spans: inlineContentSchema,
});

export const richQuoteBlockSchema = z.object({
  type: z.literal('quote'),
  spans: inlineContentSchema,
  citation: z.string().trim().max(MAX_CAPTION_LENGTH, 'La cita es demasiado larga.').optional(),
});

export interface ListItem {
  spans: InlineContent;
  children?: ListBlock[];
}

export interface ListBlock {
  type: 'list';
  ordered: boolean;
  items: ListItem[];
}

const MAX_LIST_DEPTH = 3;
const MAX_LIST_CHILDREN = 5;

/**
 * La lista se construye con una profundidad fija para que un documento
 * malicioso no pueda anidar indefinidamente y agotar la pila al validar.
 */
function createListBlockSchema(depth: number): z.ZodType<ListBlock> {
  const itemShape = {
    spans: inlineContentSchema,
    ...(depth > 0
      ? {
          children: z
            .array(createListBlockSchema(depth - 1))
            .max(MAX_LIST_CHILDREN, `Cada elemento admite hasta ${MAX_LIST_CHILDREN} listas anidadas.`)
            .optional(),
        }
      : {}),
  };

  return z
    .object({
      type: z.literal('list'),
      ordered: z.boolean(),
      items: z
        .array(z.object(itemShape).strict())
        .min(1, 'La lista necesita al menos un elemento.')
        .max(MAX_LIST_ITEMS, `La lista no puede superar los ${MAX_LIST_ITEMS} elementos.`),
    })
    .strict() as unknown as z.ZodType<ListBlock>;
}

export const listBlockSchema = createListBlockSchema(MAX_LIST_DEPTH);

export const richCodeBlockSchema = z.object({
  type: z.literal('code'),
  language: z
    .string()
    .trim()
    .min(1, 'El lenguaje no puede estar vacío.')
    .max(MAX_LANGUAGE_LENGTH, 'El lenguaje es demasiado largo.')
    .regex(/^[a-z0-9+#.-]+$/i, 'El lenguaje solo admite letras, números y signos simples.')
    .default('text'),
  code: z
    .string()
    .min(1, 'El bloque de código no puede estar vacío.')
    .max(MAX_CODE_LENGTH, 'El bloque de código es demasiado largo.'),
  filename: z
    .string()
    .trim()
    .min(1, 'El nombre del archivo no puede estar vacío.')
    .max(MAX_FILENAME_LENGTH, 'El nombre del archivo es demasiado largo.')
    .optional(),
  highlightLines: z.array(z.number().int().positive()).max(500).optional(),
});

export const richImageBlockSchema = z.object({
  type: z.literal('image'),
  src: z
    .string()
    .trim()
    .min(1, 'La imagen necesita una ruta o URL.')
    .max(MAX_IMAGE_SRC_LENGTH, 'La ruta de la imagen es demasiado larga.')
    .refine(isSafeImageSrc, 'La imagen debe usar una ruta local o una URL http/https.'),
  alt: z
    .string()
    .trim()
    .min(1, 'El texto alternativo no puede estar vacío.')
    .max(MAX_ALT_LENGTH, 'El texto alternativo es demasiado largo.'),
  width: z.number().int().positive().max(20_000, 'El ancho es demasiado grande.'),
  height: z.number().int().positive().max(20_000, 'La altura es demasiado grande.'),
  caption: z.string().trim().max(MAX_CAPTION_LENGTH, 'El pie de imagen es demasiado largo.').optional(),
});

export const richCalloutBlockSchema = z.object({
  type: z.literal('callout'),
  variant: z.enum(['note', 'tip', 'warning', 'danger']).default('note'),
  title: inlineContentSchema.optional(),
  spans: inlineContentSchema,
});

export const RICH_BLOCK_TYPES = [
  'paragraph',
  'heading',
  'quote',
  'list',
  'code',
  'image',
  'callout',
] as const;

export type RichBlockType = (typeof RICH_BLOCK_TYPES)[number];

const richBlockTypeSet: ReadonlySet<string> = new Set(RICH_BLOCK_TYPES);

export function isKnownRichBlockType(type: string): type is RichBlockType {
  return richBlockTypeSet.has(type);
}

const nonListKnownBlockSchema = z.discriminatedUnion('type', [
  richParagraphBlockSchema,
  richHeadingBlockSchema,
  richQuoteBlockSchema,
  richCodeBlockSchema,
  richImageBlockSchema,
  richCalloutBlockSchema,
]);

export const richKnownBlockSchema = z.union([nonListKnownBlockSchema, listBlockSchema]);

export type KnownRichBlock = z.infer<typeof richKnownBlockSchema>;

/**
 * Un bloque de tipo desconocido se conserva tal cual para no perder contenido
 * cuando una versión futura añade tipos nuevos.
 */
export const richUnknownBlockSchema = z
  .looseObject({
    type: z.string().trim().min(1, 'El bloque necesita un tipo.').max(80, 'El tipo es demasiado largo.'),
  })
  .refine((value) => !isKnownRichBlockType(value.type), {
    message: 'Un bloque conocido tiene un formato inválido.',
  });

export type UnknownRichBlock = z.infer<typeof richUnknownBlockSchema>;

export const richBlockSchema = z.union([richKnownBlockSchema, richUnknownBlockSchema]);

export type RichBlock = KnownRichBlock | UnknownRichBlock;

export function isKnownRichBlock(block: RichBlock): block is KnownRichBlock {
  return isKnownRichBlockType(block.type);
}

const richContentShape = z
  .array(richBlockSchema)
  .min(1, 'El contenido no puede estar vacío.')
  .max(MAX_BLOCKS, `El contenido no puede superar los ${MAX_BLOCKS} bloques.`);

export const richContentSchema = richContentShape.superRefine((blocks, ctx) => {
  blocks.forEach((block, index) => {
    if (!isKnownRichBlock(block) || block.type !== 'code') {
      return;
    }

    const highlights = block.highlightLines ?? [];
    const lineCount = block.code.split('\n').length;

    if (new Set(highlights).size !== highlights.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'highlightLines'],
        message: 'Las líneas resaltadas no pueden repetirse.',
      });
    }

    for (const line of highlights) {
      if (line > lineCount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, 'highlightLines'],
          message: `La línea ${line} no existe en el bloque.`,
        });
      }
    }
  });
});

export type RichContent = z.infer<typeof richContentShape>;

export type RichContentParseResult =
  | { ok: true; blocks: RichContent; unknownTypes: string[] }
  | { ok: false; issues: z.ZodIssue[] };

export function parseRichContent(input: unknown): RichContentParseResult {
  const result = richContentSchema.safeParse(input);

  if (!result.success) {
    return { ok: false, issues: result.error.issues };
  }

  const unknownTypes: string[] = [];

  for (const block of result.data) {
    if (!isKnownRichBlockType(block.type)) {
      unknownTypes.push(block.type);
    }
  }

  return { ok: true, blocks: result.data, unknownTypes };
}

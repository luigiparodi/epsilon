import { z } from 'zod';

/**
 * Versión del esquema de bloques. Se guarda junto a cada entrada para poder
 * evolucionar el formato sin romper el contenido existente.
 */
export const CONTENT_SCHEMA_VERSION = 1;

const MAX_PARAGRAPH_LENGTH = 20_000;
const MAX_HEADING_LENGTH = 160;
const MAX_CODE_LENGTH = 100_000;
const MAX_LANGUAGE_LENGTH = 40;
const MAX_IMAGE_SRC_LENGTH = 2_048;
const MAX_ALT_LENGTH = 400;
const MAX_CAPTION_LENGTH = 400;
const MAX_CALLOUT_LENGTH = 4_000;
const MAX_BLOCKS = 1_000;

const requiredText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} no puede estar vacío.`)
    .max(max, `${label} es demasiado largo.`);

/** Rutas locales o URL absolutas http/https; nunca `javascript:` ni `data:`. */
export function isSafeImageSrc(value: string): boolean {
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export const paragraphBlockSchema = z.object({
  type: z.literal('paragraph'),
  text: requiredText(MAX_PARAGRAPH_LENGTH, 'El párrafo'),
});

export const headingBlockSchema = z.object({
  type: z.literal('heading'),
  level: z.union([z.literal(2), z.literal(3)]),
  text: requiredText(MAX_HEADING_LENGTH, 'El encabezado'),
});

export const codeBlockSchema = z.object({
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
});

export const imageBlockSchema = z.object({
  type: z.literal('image'),
  src: z
    .string()
    .trim()
    .min(1, 'La imagen necesita una ruta o URL.')
    .max(MAX_IMAGE_SRC_LENGTH, 'La ruta de la imagen es demasiado larga.')
    .refine(isSafeImageSrc, 'La imagen debe usar una ruta local o una URL http/https.'),
  alt: requiredText(MAX_ALT_LENGTH, 'El texto alternativo'),
  width: z
    .number()
    .int('El ancho debe ser un número entero.')
    .positive('El ancho debe ser positivo.')
    .max(20_000, 'El ancho es demasiado grande.'),
  height: z
    .number()
    .int('La altura debe ser un número entero.')
    .positive('La altura debe ser positiva.')
    .max(20_000, 'La altura es demasiado grande.'),
  caption: z.string().trim().max(MAX_CAPTION_LENGTH, 'El pie de imagen es demasiado largo.').optional(),
});

export const calloutBlockSchema = z.object({
  type: z.literal('callout'),
  variant: z.enum(['note', 'warning', 'tip']).default('note'),
  title: z.string().trim().max(MAX_HEADING_LENGTH, 'El título es demasiado largo.').optional(),
  text: requiredText(MAX_CALLOUT_LENGTH, 'El aviso'),
});

export const KNOWN_BLOCK_TYPES = ['paragraph', 'heading', 'code', 'image', 'callout'] as const;

export type KnownBlockType = (typeof KNOWN_BLOCK_TYPES)[number];

const knownBlockTypeSet: ReadonlySet<string> = new Set(KNOWN_BLOCK_TYPES);

export function isKnownBlockType(type: string): type is KnownBlockType {
  return knownBlockTypeSet.has(type);
}

export const knownBlockSchema = z.discriminatedUnion('type', [
  paragraphBlockSchema,
  headingBlockSchema,
  codeBlockSchema,
  imageBlockSchema,
  calloutBlockSchema,
]);

export type KnownBlock = z.infer<typeof knownBlockSchema>;

/**
 * Un bloque de tipo desconocido se conserva tal cual, incluidos sus campos
 * extra. El `refine` evita que un bloque conocido mal formado se cuele por esta
 * rama y se guarde como si fuera desconocido.
 */
export const unknownBlockSchema = z
  .looseObject({
    type: z.string().trim().min(1, 'El bloque necesita un tipo.').max(80, 'El tipo es demasiado largo.'),
  })
  .refine((value) => !isKnownBlockType(value.type), {
    message: 'Un bloque conocido tiene un formato inválido.',
  });

export type UnknownBlock = z.infer<typeof unknownBlockSchema>;

export const blockSchema = z.union([knownBlockSchema, unknownBlockSchema]);

export type ContentBlock = z.infer<typeof blockSchema>;

export const contentSchema = z
  .array(blockSchema)
  .min(1, 'El contenido no puede estar vacío.')
  .max(MAX_BLOCKS, `El contenido no puede superar los ${MAX_BLOCKS} bloques.`);

export type ContentParseResult =
  | { ok: true; blocks: ContentBlock[]; unknownTypes: string[] }
  | { ok: false; issues: z.ZodIssue[] };

/**
 * Valida el cuerpo de una entrada. Los bloques desconocidos se aceptan y se
 * informan aparte para que el renderizador pueda omitirlos sin perder datos.
 */
export function parseContent(input: unknown): ContentParseResult {
  const result = contentSchema.safeParse(input);

  if (!result.success) {
    return { ok: false, issues: result.error.issues };
  }

  const unknownTypes: string[] = [];

  for (const block of result.data) {
    if (!isKnownBlockType(block.type)) {
      unknownTypes.push(block.type);
    }
  }

  return { ok: true, blocks: result.data, unknownTypes };
}

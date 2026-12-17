import { z } from 'zod';
import type { PostTag } from '@/db/collections';
import { normalizeSlug } from './slug';

export const MAX_TAGS = 8;
export const TAG_MAX_LENGTH = 30;

/**
 * Recorta y colapsa los espacios internos sin tocar mayúsculas ni acentos: la
 * etiqueta visible conserva la forma escrita y la identidad queda en el slug.
 */
export function normalizeTagLabel(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/** Identidad estable de una etiqueta; «Diseño» y «diseno» comparten slug. */
export function tagSlug(input: string): string {
  return normalizeSlug(input);
}

const tagListSchema = z.array(
  z.string({ error: 'Cada etiqueta debe ser texto.' }),
  { error: 'No se pudieron leer las etiquetas.' },
);

export type TagsParseResult =
  | { ok: true; tags: PostTag[] }
  | { ok: false; message: string };

function readRaw(input: unknown): { ok: true; raw: unknown } | { ok: false } {
  if (typeof input !== 'string') {
    return { ok: true, raw: input };
  }

  if (input.trim().length === 0) {
    return { ok: true, raw: [] };
  }

  try {
    return { ok: true, raw: JSON.parse(input) };
  } catch {
    return { ok: false };
  }
}

/**
 * Valida la lista de etiquetas de una entrada: recorta, colapsa espacios,
 * descarta duplicados por slug y aplica los límites de cantidad y longitud.
 */
export function parseTags(input: unknown): TagsParseResult {
  if (input === undefined || input === null) {
    return { ok: true, tags: [] };
  }

  const read = readRaw(input);

  if (!read.ok) {
    return { ok: false, message: 'No se pudieron leer las etiquetas.' };
  }

  const parsed = tagListSchema.safeParse(read.raw);

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Las etiquetas no son válidas.',
    };
  }

  if (parsed.data.length > MAX_TAGS) {
    return { ok: false, message: `Puedes asignar hasta ${MAX_TAGS} etiquetas.` };
  }

  const tags: PostTag[] = [];
  const seen = new Set<string>();

  for (const value of parsed.data) {
    const label = normalizeTagLabel(value);

    if (label.length === 0) {
      return { ok: false, message: 'Una etiqueta no puede estar vacía.' };
    }

    if (label.length > TAG_MAX_LENGTH) {
      return {
        ok: false,
        message: `La etiqueta «${label}» no puede superar los ${TAG_MAX_LENGTH} caracteres.`,
      };
    }

    const slug = tagSlug(label);

    if (!slug) {
      return {
        ok: false,
        message: `La etiqueta «${label}» necesita al menos una letra o un número.`,
      };
    }

    if (seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    tags.push({ slug, label });
  }

  return { ok: true, tags };
}

/**
 * Reutiliza la etiqueta visible ya existente cuando el slug coincide, para que
 * dos variantes escritas no creen dos formas canónicas distintas.
 */
export function resolveCanonicalTags(
  tags: readonly PostTag[],
  existing: readonly PostTag[],
): PostTag[] {
  const labelsBySlug = new Map<string, string>();

  for (const tag of existing) {
    if (!labelsBySlug.has(tag.slug)) {
      labelsBySlug.set(tag.slug, tag.label);
    }
  }

  return tags.map((tag) => ({
    slug: tag.slug,
    label: labelsBySlug.get(tag.slug) ?? tag.label,
  }));
}

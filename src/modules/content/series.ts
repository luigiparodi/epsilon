import { z } from 'zod';
import type { PostSeries } from '@/db/collections';
import { MAX_SLUG_LENGTH, normalizeSlug } from './slug';

export const MAX_SERIES_TITLE_LENGTH = 80;
export const MAX_SERIES_ORDER = 999;

const seriesSchema = z.object({
  slug: z.string().trim().optional(),
  title: z
    .string({ error: 'Escribe el título de la serie.' })
    .trim()
    .min(1, 'Escribe el título de la serie.')
    .max(
      MAX_SERIES_TITLE_LENGTH,
      `El título de la serie no puede superar los ${MAX_SERIES_TITLE_LENGTH} caracteres.`,
    ),
  order: z.preprocess(
    (value) => {
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length === 0 ? undefined : Number(trimmed);
      }

      return value;
    },
    z
      .number({ error: 'El orden debe ser un número.' })
      .int('El orden debe ser un número entero.')
      .min(1, 'El orden empieza en 1.')
      .max(MAX_SERIES_ORDER, `El orden no puede superar ${MAX_SERIES_ORDER}.`),
  ),
});

export type SeriesParseResult =
  | { ok: true; series?: PostSeries }
  | { ok: false; message: string };

/**
 * Valida la pertenencia a una serie. Sin datos devuelve una entrada sin serie;
 * con datos exige título y orden, y deriva el slug del título salvo que ya
 * venga de una serie existente.
 */
export function parseSeries(input: unknown): SeriesParseResult {
  if (input === undefined || input === null) {
    return { ok: true };
  }

  let raw = input;

  if (typeof input === 'string') {
    if (input.trim().length === 0) {
      return { ok: true };
    }

    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, message: 'No se pudieron leer los datos de la serie.' };
    }
  }

  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, message: 'No se pudieron leer los datos de la serie.' };
  }

  const parsed = seriesSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Los datos de la serie no son válidos.',
    };
  }

  const slugSource =
    parsed.data.slug && parsed.data.slug.length > 0 ? parsed.data.slug : parsed.data.title;
  const slug = normalizeSlug(slugSource);

  if (!slug) {
    return {
      ok: false,
      message: 'El título de la serie necesita al menos una letra o un número.',
    };
  }

  if (slug.length > MAX_SLUG_LENGTH) {
    return {
      ok: false,
      message: `El slug de la serie no puede superar los ${MAX_SLUG_LENGTH} caracteres.`,
    };
  }

  return {
    ok: true,
    series: { slug, title: parsed.data.title, order: parsed.data.order },
  };
}

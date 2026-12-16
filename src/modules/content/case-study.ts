import { z } from 'zod';
import type {
  CaseStudyLinkKind,
  CaseStudyMetadata,
} from '@/db/collections';

export const CASE_STUDY_ROLE_MAX_LENGTH = 120;
export const CASE_STUDY_YEAR_MIN = 2000;
export const CASE_STUDY_STACK_MAX_ITEMS = 12;
export const CASE_STUDY_STACK_ITEM_MAX_LENGTH = 40;
export const CASE_STUDY_OUTCOMES_MAX = 3;
export const CASE_STUDY_OUTCOME_LABEL_MAX_LENGTH = 40;
export const CASE_STUDY_OUTCOME_VALUE_MAX_LENGTH = 80;
export const CASE_STUDY_LINKS_MAX = 4;
export const CASE_STUDY_LINK_LABEL_MAX_LENGTH = 40;
export const CASE_STUDY_LINK_URL_MAX_LENGTH = 2_048;

export const CASE_STUDY_LINK_KINDS = ['repo', 'demo', 'writeup', 'other'] as const;

export const CASE_STUDY_LINK_KIND_LABELS: Record<CaseStudyLinkKind, string> = {
  repo: 'Repositorio',
  demo: 'Demo',
  writeup: 'Artículo',
  other: 'Otro',
};

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Convierte `"React, Node"` en un arreglo limpio y sin duplicados. */
function normalizeStack(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function dropEmptyRows(value: unknown, fields: readonly string[]): unknown {
  if (!Array.isArray(value)) {
    return value;
  }

  return value.filter((row) => {
    if (typeof row !== 'object' || row === null) {
      return true;
    }

    return fields.some((field) => {
      const item = (row as Record<string, unknown>)[field];
      return typeof item === 'string' ? item.trim().length > 0 : item !== undefined;
    });
  });
}

function caseStudySchema(now: Date) {
  const maxYear = Math.max(CASE_STUDY_YEAR_MIN + 1, now.getUTCFullYear() + 1);

  return z.object({
    role: z
      .string()
      .trim()
      .max(
        CASE_STUDY_ROLE_MAX_LENGTH,
        `El rol no puede superar los ${CASE_STUDY_ROLE_MAX_LENGTH} caracteres.`,
      )
      .optional(),
    year: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.coerce
        .number({ error: 'El año debe ser un número.' })
        .int('El año debe ser un número entero.')
        .min(CASE_STUDY_YEAR_MIN, `El año no puede ser anterior a ${CASE_STUDY_YEAR_MIN}.`)
        .max(maxYear, `El año no puede ser posterior a ${maxYear}.`)
        .optional(),
    ),
    stack: z.preprocess(
      normalizeStack,
      z
        .array(
          z
            .string()
            .trim()
            .min(1, 'Cada tecnología debe tener texto.')
            .max(
              CASE_STUDY_STACK_ITEM_MAX_LENGTH,
              `Cada tecnología no puede superar los ${CASE_STUDY_STACK_ITEM_MAX_LENGTH} caracteres.`,
            ),
        )
        .max(
          CASE_STUDY_STACK_MAX_ITEMS,
          `El stack no puede tener más de ${CASE_STUDY_STACK_MAX_ITEMS} tecnologías.`,
        )
        .default([]),
    ),
    outcomes: z.preprocess(
      (value) => dropEmptyRows(value, ['label', 'value']),
      z
        .array(
          z.object({
            label: z
              .string()
              .trim()
              .min(1, 'Cada resultado necesita una etiqueta.')
              .max(
                CASE_STUDY_OUTCOME_LABEL_MAX_LENGTH,
                `La etiqueta del resultado no puede superar los ${CASE_STUDY_OUTCOME_LABEL_MAX_LENGTH} caracteres.`,
              ),
            value: z
              .string()
              .trim()
              .min(1, 'Cada resultado necesita un valor.')
              .max(
                CASE_STUDY_OUTCOME_VALUE_MAX_LENGTH,
                `El valor del resultado no puede superar los ${CASE_STUDY_OUTCOME_VALUE_MAX_LENGTH} caracteres.`,
              ),
          }),
        )
        .max(
          CASE_STUDY_OUTCOMES_MAX,
          `Puedes añadir hasta ${CASE_STUDY_OUTCOMES_MAX} resultados.`,
        )
        .default([]),
    ),
    links: z.preprocess(
      (value) => dropEmptyRows(value, ['label', 'url']),
      z
        .array(
          z.object({
            label: z
              .string()
              .trim()
              .min(1, 'Cada enlace necesita una etiqueta.')
              .max(
                CASE_STUDY_LINK_LABEL_MAX_LENGTH,
                `La etiqueta del enlace no puede superar los ${CASE_STUDY_LINK_LABEL_MAX_LENGTH} caracteres.`,
              ),
            url: z
              .string()
              .trim()
              .max(
                CASE_STUDY_LINK_URL_MAX_LENGTH,
                `La URL no puede superar los ${CASE_STUDY_LINK_URL_MAX_LENGTH} caracteres.`,
              )
              .refine(isHttpUrl, 'La URL debe empezar por http:// o https://.'),
            kind: z.enum(CASE_STUDY_LINK_KINDS, {
              error: 'Elige un tipo de enlace válido.',
            }),
          }),
        )
        .max(CASE_STUDY_LINKS_MAX, `Puedes añadir hasta ${CASE_STUDY_LINKS_MAX} enlaces.`)
        .default([]),
    ),
  });
}

export type CaseStudyParseResult =
  | { ok: true; data?: CaseStudyMetadata }
  | { ok: false; message: string };

function isEmpty(value: CaseStudyMetadata): boolean {
  return (
    !value.role &&
    value.year === undefined &&
    value.stack.length === 0 &&
    value.outcomes.length === 0 &&
    value.links.length === 0
  );
}

/**
 * Valida y normaliza los datos de portafolio. Un caso de estudio puede
 * guardarse incompleto mientras es borrador; la publicación exige rol, año y
 * stack mediante `isCaseStudyComplete`.
 */
export function parseCaseStudy(input: unknown, now: Date = new Date()): CaseStudyParseResult {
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
      return { ok: false, message: 'No se pudieron leer los datos del caso de estudio.' };
    }
  }

  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, message: 'No se pudieron leer los datos del caso de estudio.' };
  }

  const parsed = caseStudySchema(now).safeParse(raw);

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? 'Los datos del caso de estudio no son válidos.',
    };
  }

  const data: CaseStudyMetadata = {
    ...(parsed.data.role ? { role: parsed.data.role } : {}),
    ...(parsed.data.year !== undefined ? { year: parsed.data.year } : {}),
    stack: [...new Set(parsed.data.stack)],
    outcomes: parsed.data.outcomes,
    links: parsed.data.links,
  };

  return isEmpty(data) ? { ok: true } : { ok: true, data };
}

/** Rol, año y al menos una tecnología: lo mínimo para publicar un caso. */
export function isCaseStudyComplete(value: CaseStudyMetadata | undefined): boolean {
  return Boolean(
    value &&
      value.role &&
      value.role.trim().length > 0 &&
      typeof value.year === 'number' &&
      Number.isInteger(value.year) &&
      value.stack.length > 0,
  );
}

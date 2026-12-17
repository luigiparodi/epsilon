import { z } from 'zod';
import type { CaseStudyMetadata, PostSeries, PostTag, PostType } from '@/db/collections';
import { POST_TYPES } from './admin';
import { parseCaseStudy } from './case-study';
import {
  COVER_IMAGE_MAX_LENGTH,
  EXCERPT_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from './labels';
import { parseSeries } from './series';
import { validateSlug } from './slug';
import { parseTags } from './tags';
import { isWebpImageSrc } from './url-safety';

export { COVER_IMAGE_MAX_LENGTH, EXCERPT_MAX_LENGTH, TITLE_MAX_LENGTH };

export interface PostMetadata {
  title: string;
  excerpt: string;
  postType: PostType;
  slug: string;
  /** Portada obligatoria; ruta local en /public o URL absoluta terminada en .webp. */
  coverImage: string;
  /** Ficha de portafolio; solo se guarda en casos de estudio. */
  caseStudy?: CaseStudyMetadata;
  /** Hasta ocho etiquetas libres ya normalizadas. */
  tags?: PostTag[];
  /** Pertenencia opcional a una serie con orden. */
  series?: PostSeries;
}

export type PostMetadataField = keyof PostMetadata;
export type PostMetadataFieldErrors = Partial<Record<PostMetadataField, string>>;

export interface PostMetadataState {
  fieldErrors?: PostMetadataFieldErrors;
  formError?: string;
  /** Entrada que ya posee el slug solicitado, para enlazarla desde el error. */
  slugConflict?: { id: string; title: string };
}

const metadataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe un título.')
    .max(
      TITLE_MAX_LENGTH,
      `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`,
    ),
  excerpt: z
    .string()
    .trim()
    .min(1, 'Escribe un resumen.')
    .max(
      EXCERPT_MAX_LENGTH,
      `El resumen no puede superar los ${EXCERPT_MAX_LENGTH} caracteres.`,
    ),
  postType: z.enum(POST_TYPES, { error: 'Elige un tipo de entrada válido.' }),
  slug: z.string().trim(),
  coverImage: z
    .string()
    .trim()
    .min(1, 'Ingresa la portada de la entrada.')
    .max(
      COVER_IMAGE_MAX_LENGTH,
      `La ruta de la portada no puede superar los ${COVER_IMAGE_MAX_LENGTH} caracteres.`,
    )
    .refine(
      isWebpImageSrc,
      'La portada debe ser un archivo .webp con ruta local o URL http/https.',
    ),
});

export interface PostMetadataInput {
  title: string;
  excerpt: string;
  postType: string;
  slug: string;
  coverImage: string;
  /** JSON serializado de la ficha; vacío en entradas que no son casos. */
  caseStudy?: string;
  /** JSON serializado de la lista de etiquetas. */
  tags?: string;
  /** JSON serializado de la serie; vacío en entradas sin serie. */
  series?: string;
}

export type PostMetadataValidation =
  | { ok: true; data: PostMetadata }
  | { ok: false; fieldErrors: PostMetadataFieldErrors };

/**
 * Valida los metadatos de una entrada. El slug vacío se genera a partir del
 * título; en todos los casos se normaliza antes de guardarlo. Devuelve los
 * errores por campo para que el formulario pueda señalarlos uno a uno.
 */
export function validatePostMetadata(input: PostMetadataInput): PostMetadataValidation {
  const parsed = metadataSchema.safeParse(input);

  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;

    return {
      ok: false,
      fieldErrors: {
        title: errors.title?.[0],
        excerpt: errors.excerpt?.[0],
        postType: errors.postType?.[0],
        slug: errors.slug?.[0],
        coverImage: errors.coverImage?.[0],
      },
    };
  }

  const slug = validateSlug(parsed.data.slug || parsed.data.title);

  if (!slug.ok) {
    return { ok: false, fieldErrors: { slug: slug.message } };
  }

  let caseStudy: CaseStudyMetadata | undefined;

  if (parsed.data.postType === 'case_study') {
    const portfolio = parseCaseStudy(input.caseStudy);

    if (!portfolio.ok) {
      return { ok: false, fieldErrors: { caseStudy: portfolio.message } };
    }

    caseStudy = portfolio.data;
  }

  const tags = parseTags(input.tags);

  if (!tags.ok) {
    return { ok: false, fieldErrors: { tags: tags.message } };
  }

  const series = parseSeries(input.series);

  if (!series.ok) {
    return { ok: false, fieldErrors: { series: series.message } };
  }

  return {
    ok: true,
    data: {
      title: parsed.data.title,
      excerpt: parsed.data.excerpt,
      postType: parsed.data.postType,
      slug: slug.slug,
      coverImage: parsed.data.coverImage,
      ...(caseStudy ? { caseStudy } : {}),
      tags: tags.tags,
      ...(series.series ? { series: series.series } : {}),
    },
  };
}

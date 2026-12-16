import type { CaseStudyMetadata, PostStatus, PostType } from '@/db/collections';
import { isCaseStudyComplete } from './case-study';
import { toRenderableDocument } from './document';
import { isKnownRichBlock } from './rich-blocks';
import { isWebpImageSrc } from './url-safety';

export type PublicationAction = 'publish' | 'unpublish' | 'schedule' | 'archive' | 'restore';

/**
 * Transiciones permitidas del ciclo editorial. `unpublish` devuelve a borrador;
 * `archive` retira de la vista pública sin borrar el contenido.
 */
const ALLOWED_FROM: Record<PublicationAction, readonly PostStatus[]> = {
  publish: ['draft', 'scheduled', 'archived'],
  unpublish: ['published', 'scheduled'],
  schedule: ['draft', 'scheduled', 'archived'],
  archive: ['published', 'scheduled'],
  restore: ['archived'],
};

export function canApplyPublicationAction(
  action: PublicationAction,
  currentStatus: PostStatus,
): boolean {
  return ALLOWED_FROM[action].includes(currentStatus);
}

/**
 * Cuenta los bloques que el renderizador público sabe mostrar. Un cuerpo vacío
 * o compuesto solo por bloques desconocidos no se puede publicar.
 */
export function countRenderableBlocks(content: unknown, version: number): number {
  const document = toRenderableDocument(content, version);

  if (!document.supported) {
    return 0;
  }

  return document.blocks.filter(isKnownRichBlock).length;
}

export interface PublicationDecisionInput {
  action: PublicationAction;
  currentStatus: PostStatus;
  currentPublishedAt?: Date;
  publishedAt?: Date;
  blockCount: number;
  /** Portada guardada; obligatoria (y WebP) para publicar o programar. */
  coverImage?: string;
  /** Tipo de entrada; un caso de estudio exige su ficha completa. */
  postType?: PostType;
  caseStudy?: CaseStudyMetadata;
  now: Date;
}

export type PublicationDecision =
  | { ok: true; status: PostStatus; publishedAt?: Date }
  | {
      ok: false;
      reason:
        | 'invalid_transition'
        | 'empty_content'
        | 'missing_cover'
        | 'incomplete_case_study'
        | 'invalid_date';
    };

/**
 * Resuelve la transición sin tocar la base. Publicar conserva la fecha original
 * si ya existía y era pasada; programar exige una fecha futura. Ninguna de las
 * dos puede completarse sin una portada WebP.
 */
export function decidePublication(
  input: PublicationDecisionInput,
): PublicationDecision {
  if (!canApplyPublicationAction(input.action, input.currentStatus)) {
    return { ok: false, reason: 'invalid_transition' };
  }

  if (
    (input.action === 'publish' || input.action === 'schedule') &&
    input.blockCount === 0
  ) {
    return { ok: false, reason: 'empty_content' };
  }

  if (
    (input.action === 'publish' || input.action === 'schedule') &&
    !(input.coverImage !== undefined && isWebpImageSrc(input.coverImage))
  ) {
    return { ok: false, reason: 'missing_cover' };
  }

  if (
    (input.action === 'publish' || input.action === 'schedule') &&
    input.postType === 'case_study' &&
    !isCaseStudyComplete(input.caseStudy)
  ) {
    return { ok: false, reason: 'incomplete_case_study' };
  }

  if (input.action === 'schedule') {
    if (
      !input.publishedAt ||
      Number.isNaN(input.publishedAt.getTime()) ||
      input.publishedAt <= input.now
    ) {
      return { ok: false, reason: 'invalid_date' };
    }

    return { ok: true, status: 'scheduled', publishedAt: input.publishedAt };
  }

  if (input.action === 'publish') {
    const publishedAt =
      input.currentPublishedAt && input.currentPublishedAt <= input.now
        ? input.currentPublishedAt
        : input.now;

    return { ok: true, status: 'published', publishedAt };
  }

  if (input.action === 'archive') {
    return {
      ok: true,
      status: 'archived',
      ...(input.currentPublishedAt ? { publishedAt: input.currentPublishedAt } : {}),
    };
  }

  return {
    ok: true,
    status: 'draft',
    ...(input.currentPublishedAt ? { publishedAt: input.currentPublishedAt } : {}),
  };
}

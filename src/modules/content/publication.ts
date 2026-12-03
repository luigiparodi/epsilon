import type { PostStatus } from '@/db/collections';
import { toRenderableDocument } from './document';
import { isKnownRichBlock } from './rich-blocks';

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
  now: Date;
}

export type PublicationDecision =
  | { ok: true; status: PostStatus; publishedAt?: Date }
  | { ok: false; reason: 'invalid_transition' | 'empty_content' | 'invalid_date' };

/**
 * Resuelve la transición sin tocar la base. Publicar conserva la fecha original
 * si ya existía y era pasada; programar exige una fecha futura.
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

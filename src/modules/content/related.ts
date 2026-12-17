import type { PostSeries, PostTag, PostType } from '@/db/collections';

export const RELATED_LIMIT = 3;
export const RELATED_CANDIDATE_LIMIT = 24;

/** Pesos explícitos: una serie compartida pesa más que una etiqueta suelta. */
export const SERIES_WEIGHT = 3;
export const TAG_WEIGHT = 2;
export const TYPE_WEIGHT = 1;

export interface RelatedScorable {
  postType: PostType;
  tags?: readonly PostTag[];
  series?: PostSeries;
  publishedAt?: Date;
}

function publishedTime(value: Date | undefined): number {
  return value ? value.getTime() : Number.NEGATIVE_INFINITY;
}

/**
 * Puntuación determinista de un candidato frente a la entrada actual. No
 * consulta la base: la visibilidad ya se filtró en la consulta que lo trajo.
 */
export function relatedScore(candidate: RelatedScorable, current: RelatedScorable): number {
  let score = 0;

  if (current.series && candidate.series && candidate.series.slug === current.series.slug) {
    score += SERIES_WEIGHT;
  }

  const currentTags = new Set((current.tags ?? []).map((tag) => tag.slug));

  for (const tag of candidate.tags ?? []) {
    if (currentTags.has(tag.slug)) {
      score += TAG_WEIGHT;
    }
  }

  if (candidate.postType === current.postType) {
    score += TYPE_WEIGHT;
  }

  return score;
}

/**
 * Ordena los candidatos por puntuación, desempata por fecha de publicación
 * descendente y por identificador para que el resultado sea estable. Excluye
 * la entrada actual aunque el llamador la incluya por descuido.
 */
export function rankRelated<T extends RelatedScorable>(
  candidates: readonly T[],
  current: RelatedScorable & { id: string },
  getId: (item: T) => string,
  limit: number = RELATED_LIMIT,
): T[] {
  return candidates
    .filter((item) => getId(item) !== current.id)
    .map((item) => ({ item, score: relatedScore(item, current) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        publishedTime(b.item.publishedAt) - publishedTime(a.item.publishedAt) ||
        getId(a.item).localeCompare(getId(b.item)),
    )
    .slice(0, Math.max(0, limit))
    .map(({ item }) => item);
}

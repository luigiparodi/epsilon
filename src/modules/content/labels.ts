import type { PostType } from '@/db/collections';

export const POST_TYPE_LABELS: Record<PostType, string> = {
  article: 'Artículo',
  deep_dive: 'Análisis',
  case_study: 'Caso de estudio',
};

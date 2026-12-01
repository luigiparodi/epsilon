import type { PostStatus, PostType } from '@/db/collections';

export const POST_TYPE_LABELS: Record<PostType, string> = {
  article: 'Artículo',
  deep_dive: 'Análisis',
  case_study: 'Caso de estudio',
};

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  draft: 'Borrador',
  scheduled: 'Programada',
  published: 'Publicada',
  archived: 'Archivada',
};

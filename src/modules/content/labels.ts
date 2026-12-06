import type { PostStatus, PostType } from '@/db/collections';

export const TITLE_MAX_LENGTH = 120;
export const EXCERPT_MAX_LENGTH = 280;
export const COVER_IMAGE_MAX_LENGTH = 2_048;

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

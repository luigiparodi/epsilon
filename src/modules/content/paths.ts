import type { PostType } from '@/db/collections';

/** El archivo de blogs no mezcla casos de estudio. */
export const BLOG_POST_TYPES = ['article', 'deep_dive'] as const satisfies readonly PostType[];

/** El portafolio solo muestra casos de estudio. */
export const WORK_POST_TYPES = ['case_study'] as const satisfies readonly PostType[];

/**
 * Ruta pública canónica de una entrada. Es la única función que decide si una
 * entrada vive en `/blog` o en `/work`; todo enlace, metadata y sitemap pasa
 * por aquí.
 */
export function publicPath(post: { postType: PostType; slug: string }): string {
  return post.postType === 'case_study' ? `/work/${post.slug}` : `/blog/${post.slug}`;
}

/** Índice que corresponde a un tipo de entrada. */
export function sectionPath(postType: PostType): '/blog' | '/work' {
  return postType === 'case_study' ? '/work' : '/blog';
}

/** Ruta pública de una etiqueta; la identidad es el slug, no la forma escrita. */
export function tagPath(slug: string): string {
  return `/tags/${slug}`;
}

/** Ruta pública de una serie. */
export function seriesPath(slug: string): string {
  return `/series/${slug}`;
}

/** La búsqueda vive fuera del sitemap y siempre lleva `noindex`. */
export const SEARCH_PATH = '/search';

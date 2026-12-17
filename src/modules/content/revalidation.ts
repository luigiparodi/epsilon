import { revalidatePath, updateTag } from 'next/cache';
import { POSTS_CACHE_TAG } from './cache-tags';

/**
 * Invalida el contenido público después de una escritura editorial. En Next 16
 * `updateTag` expira la etiqueta de inmediato dentro de un Server Action (el
 * equivalente actual de `revalidateTag('posts')`) y `revalidatePath` refresca
 * las rutas estáticas que no dependen solo de la etiqueta.
 */
export function revalidatePublicContent(): void {
  updateTag(POSTS_CACHE_TAG);
  revalidatePath('/');
  revalidatePath('/blog');
  revalidatePath('/blog/[slug]', 'page');
  revalidatePath('/work');
  revalidatePath('/work/[slug]', 'page');
  revalidatePath('/tags/[slug]', 'page');
  revalidatePath('/series/[slug]', 'page');
  revalidatePath('/sitemap.xml');
}

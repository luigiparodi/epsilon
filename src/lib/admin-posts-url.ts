import type { AdminStatusFilter, AdminTypeFilter } from '@/modules/content/admin';

export interface AdminPostsQuery {
  status?: AdminStatusFilter;
  type?: AdminTypeFilter;
  page?: number;
}

/** Construye la URL del listado conservando filtros al paginar o cambiar de estado. */
export function adminPostsHref({ status, type, page }: AdminPostsQuery = {}): string {
  const params = new URLSearchParams();

  if (status && status !== 'all') {
    params.set('status', status);
  }

  if (type && type !== 'all') {
    params.set('type', type);
  }

  if (page && page > 1) {
    params.set('page', String(page));
  }

  const query = params.toString();
  return query ? `/admin/posts?${query}` : '/admin/posts';
}

import { describe, expect, it } from 'vitest';
import { adminPostsHref } from '@/lib/admin-posts-url';

describe('URL del listado editorial', () => {
  it('usa la ruta limpia sin filtros ni página', () => {
    expect(adminPostsHref()).toBe('/admin/posts');
    expect(adminPostsHref({ status: 'all', type: 'all', page: 1 })).toBe('/admin/posts');
  });

  it('incluye solo los filtros activos', () => {
    expect(adminPostsHref({ status: 'draft' })).toBe('/admin/posts?status=draft');
    expect(adminPostsHref({ type: 'deep_dive' })).toBe('/admin/posts?type=deep_dive');
    expect(adminPostsHref({ status: 'published', type: 'case_study' })).toBe(
      '/admin/posts?status=published&type=case_study',
    );
  });

  it('conserva los filtros al paginar y omite la página 1', () => {
    expect(adminPostsHref({ status: 'scheduled', type: 'article', page: 2 })).toBe(
      '/admin/posts?status=scheduled&type=article&page=2',
    );
    expect(adminPostsHref({ status: 'scheduled', page: 1 })).toBe(
      '/admin/posts?status=scheduled',
    );
  });
});

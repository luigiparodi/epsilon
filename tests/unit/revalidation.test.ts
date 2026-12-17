import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

import { revalidatePath, updateTag } from 'next/cache';
import { POSTS_CACHE_TAG } from '@/modules/content/cache-tags';
import { revalidatePublicContent } from '@/modules/content/revalidation';

describe('revalidación del contenido público', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('expira la etiqueta compartida y las rutas públicas', () => {
    revalidatePublicContent();

    expect(updateTag).toHaveBeenCalledTimes(1);
    expect(updateTag).toHaveBeenCalledWith(POSTS_CACHE_TAG);

    const paths = vi.mocked(revalidatePath).mock.calls.map(([path]) => path);

    expect(paths).toEqual(
      expect.arrayContaining([
        '/',
        '/blog',
        '/blog/[slug]',
        '/tags/[slug]',
        '/series/[slug]',
        '/sitemap.xml',
      ]),
    );
  });
});

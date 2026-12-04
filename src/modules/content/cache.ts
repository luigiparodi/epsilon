import { ObjectId } from 'mongodb';
import { unstable_cache } from 'next/cache';
import { getDb } from '@/db/client';
import {
  listVisiblePosts,
  listVisibleSitemapEntries,
  type PaginatedPosts,
  type PostSummary,
  type SitemapEntry,
} from './repository';
import { POSTS_CACHE_TAG } from './cache-tags';

/**
 * La caché de datos de Next serializa con JSON, así que las fechas y los
 * ObjectId se guardan como texto y se reconstruyen al salir. Los tipos
 * públicos del repositorio no cambian.
 */
type CachedSummary = Omit<PostSummary, 'id' | 'publishedAt'> & {
  id: string;
  publishedAt?: string;
};

type CachedPosts = Omit<PaginatedPosts, 'items'> & { items: CachedSummary[] };

type CachedSitemapEntry = {
  slug: string;
  updatedAt: string;
  publishedAt?: string;
};

const cachedVisiblePosts = unstable_cache(
  async (page: number, pageSize: number): Promise<CachedPosts> => {
    const result = await listVisiblePosts(await getDb(), { page, pageSize });

    return {
      ...result,
      items: result.items.map((item) => ({
        ...item,
        id: item.id.toString(),
        publishedAt: item.publishedAt?.toISOString(),
      })),
    };
  },
  ['visible-posts'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getVisiblePosts(page: number, pageSize: number): Promise<PaginatedPosts> {
  const result = await cachedVisiblePosts(page, pageSize);

  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      id: new ObjectId(item.id),
      publishedAt: item.publishedAt ? new Date(item.publishedAt) : undefined,
    })),
  };
}

const cachedVisibleSitemapEntries = unstable_cache(
  async (): Promise<CachedSitemapEntry[]> => {
    const entries = await listVisibleSitemapEntries(await getDb());

    return entries.map((entry) => ({
      slug: entry.slug,
      updatedAt: entry.updatedAt.toISOString(),
      publishedAt: entry.publishedAt?.toISOString(),
    }));
  },
  ['visible-sitemap'],
  { tags: [POSTS_CACHE_TAG], revalidate: 3600 },
);

export async function getVisibleSitemapEntries(): Promise<SitemapEntry[]> {
  const entries = await cachedVisibleSitemapEntries();

  return entries.map((entry) => ({
    slug: entry.slug,
    updatedAt: new Date(entry.updatedAt),
    publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : undefined,
  }));
}

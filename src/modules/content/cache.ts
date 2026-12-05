import { ObjectId } from 'mongodb';
import { unstable_cache } from 'next/cache';
import { getDb } from '@/db/client';
import {
  loadHomepagePosts,
  listVisiblePosts,
  listVisibleSitemapEntries,
  type HomepagePosts,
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

type CachedHomepage = {
  featured: CachedSummary | null;
  explicit: boolean;
  latest: CachedSummary[];
  total: number;
};

type CachedSitemapEntry = {
  slug: string;
  updatedAt: string;
  publishedAt?: string;
};

function serializeSummary(item: PostSummary): CachedSummary {
  return {
    ...item,
    id: item.id.toString(),
    publishedAt: item.publishedAt?.toISOString(),
  };
}

function deserializeSummary(item: CachedSummary): PostSummary {
  return {
    ...item,
    id: new ObjectId(item.id),
    publishedAt: item.publishedAt ? new Date(item.publishedAt) : undefined,
  };
}

const cachedVisiblePosts = unstable_cache(
  async (page: number, pageSize: number): Promise<CachedPosts> => {
    const result = await listVisiblePosts(await getDb(), { page, pageSize });

    return {
      ...result,
      items: result.items.map(serializeSummary),
    };
  },
  ['visible-posts'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getVisiblePosts(page: number, pageSize: number): Promise<PaginatedPosts> {
  const result = await cachedVisiblePosts(page, pageSize);

  return {
    ...result,
    items: result.items.map(deserializeSummary),
  };
}

const cachedHomepagePosts = unstable_cache(
  async (): Promise<CachedHomepage> => {
    const result = await loadHomepagePosts(await getDb());

    return {
      featured: result.featured ? serializeSummary(result.featured) : null,
      explicit: result.explicit,
      latest: result.latest.map(serializeSummary),
      total: result.total,
    };
  },
  ['homepage-posts'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getHomepagePosts(): Promise<HomepagePosts> {
  const result = await cachedHomepagePosts();

  return {
    featured: result.featured ? deserializeSummary(result.featured) : null,
    explicit: result.explicit,
    latest: result.latest.map(deserializeSummary),
    total: result.total,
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

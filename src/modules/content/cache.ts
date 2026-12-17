import { ObjectId } from 'mongodb';
import { unstable_cache } from 'next/cache';
import type { PostType } from '@/db/collections';
import { getDb } from '@/db/client';
import {
  findRelatedPosts,
  findSeriesArchive,
  findTagArchive,
  listVisiblePosts,
  listVisibleSitemapEntries,
  listVisibleTaxonomyEntries,
  loadHomepagePosts,
  type HomepagePosts,
  type PaginatedPosts,
  type PostSummary,
  type SeriesArchive,
  type SitemapEntry,
  type TagArchive,
  type VisibleTaxonomy,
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
  postType: PostType;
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
  async (page: number, pageSize: number, typesKey: string): Promise<CachedPosts> => {
    const postTypes = typesKey === 'all' ? undefined : (typesKey.split(',') as PostType[]);
    const result = await listVisiblePosts(await getDb(), { page, pageSize, postTypes });

    return {
      ...result,
      items: result.items.map(serializeSummary),
    };
  },
  ['visible-posts'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getVisiblePosts(
  page: number,
  pageSize: number,
  postTypes?: readonly PostType[],
): Promise<PaginatedPosts> {
  // La clave incluye los tipos para que `/blog` y `/work` nunca compartan
  // resultados cacheados.
  const typesKey = postTypes && postTypes.length > 0 ? [...postTypes].sort().join(',') : 'all';
  const result = await cachedVisiblePosts(page, pageSize, typesKey);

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
      postType: entry.postType,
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
    postType: entry.postType,
    updatedAt: new Date(entry.updatedAt),
    publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : undefined,
  }));
}

type CachedTagArchive = { slug: string; label: string; posts: CachedPosts };
type CachedSeriesArchive = { slug: string; title: string; parts: CachedSummary[] };
type CachedTaxonomy = {
  tags: Array<{ slug: string; label: string; updatedAt: string }>;
  series: Array<{ slug: string; title: string; updatedAt: string }>;
};

const cachedTagArchive = unstable_cache(
  async (slug: string, page: number, pageSize: number): Promise<CachedTagArchive | null> => {
    const result = await findTagArchive(await getDb(), slug, { page, pageSize });

    if (!result) {
      return null;
    }

    return {
      slug: result.slug,
      label: result.label,
      posts: { ...result.posts, items: result.posts.items.map(serializeSummary) },
    };
  },
  ['tag-archive'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getTagArchive(
  slug: string,
  page: number,
  pageSize: number,
): Promise<TagArchive | null> {
  const result = await cachedTagArchive(slug, page, pageSize);

  if (!result) {
    return null;
  }

  return {
    slug: result.slug,
    label: result.label,
    posts: { ...result.posts, items: result.posts.items.map(deserializeSummary) },
  };
}

const cachedSeriesArchive = unstable_cache(
  async (slug: string): Promise<CachedSeriesArchive | null> => {
    const result = await findSeriesArchive(await getDb(), slug);

    if (!result) {
      return null;
    }

    return {
      slug: result.slug,
      title: result.title,
      parts: result.parts.map(serializeSummary),
    };
  },
  ['series-archive'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

export async function getSeriesArchive(slug: string): Promise<SeriesArchive | null> {
  const result = await cachedSeriesArchive(slug);

  if (!result) {
    return null;
  }

  return {
    slug: result.slug,
    title: result.title,
    parts: result.parts.map(deserializeSummary),
  };
}

export interface RelatedSourceInput {
  id: ObjectId;
  postType: PostType;
  tags?: readonly { slug: string; label: string }[];
  series?: { slug: string; title: string; order: number };
}

const cachedRelatedPosts = unstable_cache(
  async (
    postId: string,
    postType: PostType,
    tagSlugsKey: string,
    seriesSlug: string,
    seriesTitle: string,
  ): Promise<CachedSummary[]> => {
    const tagSlugs = tagSlugsKey.length > 0 ? tagSlugsKey.split(',') : [];
    const result = await findRelatedPosts(await getDb(), {
      id: new ObjectId(postId),
      postType,
      tags: tagSlugs.map((slug) => ({ slug, label: slug })),
      ...(seriesSlug.length > 0
        ? { series: { slug: seriesSlug, title: seriesTitle, order: 0 } }
        : {}),
    });

    return result.map(serializeSummary);
  },
  ['related-posts'],
  { tags: [POSTS_CACHE_TAG], revalidate: 60 },
);

/**
 * Los relacionados dependen de las etiquetas, la serie y el tipo de la entrada
 * actual; la clave incluye esa firma para no servir resultados de otra versión.
 */
export async function getRelatedPosts(source: RelatedSourceInput): Promise<PostSummary[]> {
  const tagSlugsKey = (source.tags ?? []).map((tag) => tag.slug).join(',');
  const result = await cachedRelatedPosts(
    source.id.toString(),
    source.postType,
    tagSlugsKey,
    source.series?.slug ?? '',
    source.series?.title ?? '',
  );

  return result.map(deserializeSummary);
}

const cachedVisibleTaxonomy = unstable_cache(
  async (): Promise<CachedTaxonomy> => {
    const result = await listVisibleTaxonomyEntries(await getDb());

    return {
      tags: result.tags.map((tag) => ({ ...tag, updatedAt: tag.updatedAt.toISOString() })),
      series: result.series.map((series) => ({
        ...series,
        updatedAt: series.updatedAt.toISOString(),
      })),
    };
  },
  ['visible-taxonomy'],
  { tags: [POSTS_CACHE_TAG], revalidate: 3600 },
);

export async function getVisibleTaxonomy(): Promise<VisibleTaxonomy> {
  const result = await cachedVisibleTaxonomy();

  return {
    tags: result.tags.map((tag) => ({ ...tag, updatedAt: new Date(tag.updatedAt) })),
    series: result.series.map((series) => ({ ...series, updatedAt: new Date(series.updatedAt) })),
  };
}

export interface PostDiscovery {
  related: PostSummary[];
  /** Partes visibles de la serie, en orden; vacío si la entrada no tiene serie. */
  seriesParts: PostSummary[];
}

/**
 * Reúne los relacionados y las partes visibles de la serie para el detalle.
 * Un fallo de estas consultas secundarias no tumba el artículo: se registra y
 * la página sigue mostrando el contenido principal sin esos bloques.
 */
export async function getPostDiscovery(post: {
  id: ObjectId;
  postType: PostType;
  tags?: readonly { slug: string; label: string }[];
  series?: { slug: string; title: string; order: number };
}): Promise<PostDiscovery> {
  try {
    const [related, series] = await Promise.all([
      getRelatedPosts({
        id: post.id,
        postType: post.postType,
        ...(post.tags ? { tags: post.tags } : {}),
        ...(post.series ? { series: post.series } : {}),
      }),
      post.series ? getSeriesArchive(post.series.slug) : Promise.resolve(null),
    ]);

    return { related, seriesParts: series?.parts ?? [] };
  } catch (error) {
    console.error('No se pudo cargar el descubrimiento de la entrada.', error);
    return { related: [], seriesParts: [] };
  }
}

import type { Db, Filter, ObjectId } from 'mongodb';
import {
  getCollections,
  type CaseStudyMetadata,
  type PostDoc,
  type PostStatus,
  type PostType,
} from '@/db/collections';

export interface PostSummary {
  id: ObjectId;
  slug: string;
  title: string;
  excerpt: string;
  postType: PostType;
  status: PostStatus;
  featured: boolean;
  /** Portada WebP; puede faltar en entradas anteriores a la regla. */
  coverImage?: string;
  /** Ficha de portafolio, solo en casos de estudio. */
  caseStudy?: CaseStudyMetadata;
  publishedAt?: Date;
}

export interface PostDetail extends PostSummary {
  content: unknown[];
  contentSchemaVersion: number;
  updatedAt: Date;
}

export interface PaginatedPosts {
  items: PostSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface SlugResolution {
  post: PostDetail;
  /** Verdadero si el slug consultado es histórico y la ruta debe redirigir. */
  historical: boolean;
}

export interface ListOptions {
  page?: number;
  pageSize?: number;
  now?: Date;
  /** Limita el listado a los tipos indicados; vacío significa todos. */
  postTypes?: readonly PostType[];
}

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

/**
 * Una entrada es visible si está publicada, o si está programada y su fecha ya
 * pasó. El estado archivado nunca es visible.
 */
export function isVisible(post: Pick<PostDoc, 'status' | 'publishedAt'>, now: Date): boolean {
  if (post.status === 'published') {
    return true;
  }

  return post.status === 'scheduled' && post.publishedAt !== undefined && post.publishedAt <= now;
}

function visibleFilter(now: Date, postTypes?: readonly PostType[]): Filter<PostDoc> {
  const visibility: Filter<PostDoc> = {
    $or: [{ status: 'published' }, { status: 'scheduled', publishedAt: { $lte: now } }],
  };

  if (!postTypes || postTypes.length === 0) {
    return visibility;
  }

  // `visibleFilter` ya usa `$or`: combinarlo con `postType` exige `$and` para
  // no reemplazar una condición con la otra.
  return { $and: [visibility, { postType: { $in: [...postTypes] } }] };
}

function toSummary(post: PostDoc): PostSummary {
  return {
    id: post._id,
    slug: post.currentSlug,
    title: post.title,
    excerpt: post.excerpt,
    postType: post.postType,
    status: post.status,
    featured: post.featured === true,
    coverImage: post.coverImage,
    ...(post.caseStudy ? { caseStudy: post.caseStudy } : {}),
    publishedAt: post.publishedAt,
  };
}

function toDetail(post: PostDoc): PostDetail {
  return {
    ...toSummary(post),
    content: post.content,
    contentSchemaVersion: post.contentSchemaVersion,
    updatedAt: post.updatedAt,
  };
}

export async function listVisiblePosts(db: Db, options: ListOptions = {}): Promise<PaginatedPosts> {
  const { posts } = getCollections(db);
  const now = options.now ?? new Date();
  const page = Math.max(1, Math.trunc(options.page ?? 1));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(options.pageSize ?? DEFAULT_PAGE_SIZE)));
  const filter = visibleFilter(now, options.postTypes);

  const [documents, total] = await Promise.all([
    posts
      .find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    posts.countDocuments(filter),
  ]);

  return {
    items: documents.map(toSummary),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}

export interface HomepagePosts {
  /** Entrada que ocupa el hero; puede ser la última si no hay ninguna destacada. */
  featured: PostSummary | null;
  /** Verdadero si la entrada del hero se marcó explícitamente como destacada. */
  explicit: boolean;
  /** Hasta cinco entradas recientes, sin repetir la del hero. */
  latest: PostSummary[];
  total: number;
}

export const HOMEPAGE_LATEST = 5;

/**
 * La portada muestra una sola entrada destacada. Si nadie la marcó, cae en la
 * última publicada para que el hero nunca quede vacío con contenido disponible.
 */
export async function findFeaturedVisiblePost(
  db: Db,
  now: Date = new Date(),
): Promise<PostSummary | null> {
  const { posts } = getCollections(db);
  const post = await posts.findOne(
    { ...visibleFilter(now), featured: true },
    { sort: { publishedAt: -1 } },
  );

  return post ? toSummary(post) : null;
}

export async function loadHomepagePosts(
  db: Db,
  now: Date = new Date(),
): Promise<HomepagePosts> {
  const [featured, list] = await Promise.all([
    findFeaturedVisiblePost(db, now),
    listVisiblePosts(db, { page: 1, pageSize: HOMEPAGE_LATEST + 1, now }),
  ]);

  const hero = featured ?? list.items[0] ?? null;
  const latest = hero
    ? list.items
        .filter((item) => item.id.toString() !== hero.id.toString())
        .slice(0, HOMEPAGE_LATEST)
    : [];

  return {
    featured: hero,
    explicit: featured !== null,
    latest,
    total: list.total,
  };
}

export interface SitemapEntry {
  slug: string;
  postType: PostType;
  updatedAt: Date;
  publishedAt?: Date;
}

/**
 * Entradas que deben aparecer en el sitemap: las mismas visibles para un
 * visitante anónimo, sin borradores, archivadas ni programadas futuras.
 */
export async function listVisibleSitemapEntries(
  db: Db,
  now: Date = new Date(),
): Promise<SitemapEntry[]> {
  const { posts } = getCollections(db);
  const documents = await posts
    .find(visibleFilter(now), {
      projection: { currentSlug: 1, postType: 1, updatedAt: 1, publishedAt: 1 },
    })
    .sort({ publishedAt: -1 })
    .toArray();

  return documents.map((post) => ({
    slug: post.currentSlug,
    postType: post.postType,
    updatedAt: post.updatedAt,
    publishedAt: post.publishedAt,
  }));
}

export async function findVisiblePostBySlug(
  db: Db,
  slug: string,
  now: Date = new Date(),
): Promise<SlugResolution | null> {
  const { posts, slugs } = getCollections(db);
  const slugDocument = await slugs.findOne({ slug });

  if (!slugDocument) {
    return null;
  }

  const post = await posts.findOne({ _id: slugDocument.postId });

  if (!post || !isVisible(post, now)) {
    return null;
  }

  return { post: toDetail(post), historical: slugDocument.kind === 'historical' };
}

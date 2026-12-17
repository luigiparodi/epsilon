import type { Db, Filter, ObjectId } from 'mongodb';
import {
  getCollections,
  type CaseStudyMetadata,
  type PostDoc,
  type PostSeries,
  type PostStatus,
  type PostTag,
  type PostType,
} from '@/db/collections';
import { RELATED_CANDIDATE_LIMIT, RELATED_LIMIT, rankRelated } from './related';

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
  /** Etiquetas visibles de la entrada; la identidad de cada una es su slug. */
  tags?: PostTag[];
  /** Pertenencia a una serie con su orden dentro de ella. */
  series?: PostSeries;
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
    ...(post.tags && post.tags.length > 0 ? { tags: post.tags } : {}),
    ...(post.series ? { series: post.series } : {}),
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

function pageParams(options: { page?: number; pageSize?: number }): {
  page: number;
  pageSize: number;
} {
  return {
    page: Math.max(1, Math.trunc(options.page ?? 1)),
    pageSize: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(options.pageSize ?? DEFAULT_PAGE_SIZE))),
  };
}

export interface TagArchive {
  slug: string;
  label: string;
  posts: PaginatedPosts;
}

/**
 * Archivo público de una etiqueta. Devuelve `null` cuando ninguna entrada
 * visible la usa: la página responde 404 y la etiqueta queda fuera del sitemap.
 */
export async function findTagArchive(
  db: Db,
  slug: string,
  options: { page?: number; pageSize?: number; now?: Date } = {},
): Promise<TagArchive | null> {
  const { posts } = getCollections(db);
  const now = options.now ?? new Date();
  const { page, pageSize } = pageParams(options);
  const filter: Filter<PostDoc> = {
    $and: [visibleFilter(now), { 'tags.slug': slug }],
  };

  const [anchor, documents, total] = await Promise.all([
    posts.findOne(filter, { projection: { tags: 1 }, sort: { publishedAt: -1 } }),
    posts
      .find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    posts.countDocuments(filter),
  ]);

  if (!anchor) {
    return null;
  }

  const label = anchor.tags?.find((tag) => tag.slug === slug)?.label ?? slug;

  return {
    slug,
    label,
    posts: {
      items: documents.map(toSummary),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export interface SeriesArchive {
  slug: string;
  title: string;
  /** Partes visibles en orden de `series.order`. */
  parts: PostSummary[];
}

export async function findSeriesArchive(
  db: Db,
  slug: string,
  now: Date = new Date(),
): Promise<SeriesArchive | null> {
  const { posts } = getCollections(db);
  const documents = await posts
    .find({ $and: [visibleFilter(now), { 'series.slug': slug }] })
    .sort({ 'series.order': 1 })
    .toArray();
  const first = documents[0];

  if (!first?.series) {
    return null;
  }

  return {
    slug,
    title: first.series.title,
    parts: documents.map(toSummary),
  };
}

export interface RelatedSource {
  id: ObjectId;
  postType: PostType;
  tags?: readonly PostTag[];
  series?: PostSeries;
}

/**
 * Relacionados visibles para el detalle. Primero puntúa entradas que comparten
 * etiqueta o serie; si no alcanzan, completa con las más recientes del mismo
 * tipo. La visibilidad y la exclusión de la entrada actual viven en la consulta.
 */
export async function findRelatedPosts(
  db: Db,
  source: RelatedSource,
  options: { limit?: number; now?: Date } = {},
): Promise<PostSummary[]> {
  const { posts } = getCollections(db);
  const now = options.now ?? new Date();
  const limit = Math.max(0, options.limit ?? RELATED_LIMIT);
  const visible = visibleFilter(now);
  const tagSlugs = (source.tags ?? []).map((tag) => tag.slug);
  const relationClauses: Filter<PostDoc>[] = [];

  if (tagSlugs.length > 0) {
    relationClauses.push({ 'tags.slug': { $in: tagSlugs } });
  }

  if (source.series) {
    relationClauses.push({ 'series.slug': source.series.slug });
  }

  let chosen: PostSummary[] = [];

  if (relationClauses.length > 0 && limit > 0) {
    const documents = await posts
      .find({ $and: [visible, { _id: { $ne: source.id } }, { $or: relationClauses }] })
      .sort({ publishedAt: -1 })
      .limit(RELATED_CANDIDATE_LIMIT)
      .toArray();

    chosen = rankRelated(
      documents.map(toSummary),
      {
        id: source.id.toString(),
        postType: source.postType,
        tags: source.tags,
        series: source.series,
      },
      (item) => item.id.toString(),
      limit,
    );
  }

  const remaining = limit - chosen.length;

  if (remaining > 0) {
    const recent = await posts
      .find({
        $and: [
          visible,
          { postType: source.postType },
          { _id: { $nin: [source.id, ...chosen.map((item) => item.id)] } },
        ],
      })
      .sort({ publishedAt: -1 })
      .limit(remaining)
      .toArray();

    chosen = [...chosen, ...recent.map(toSummary)];
  }

  return chosen;
}

export interface SearchPostsOptions {
  query: string;
  page?: number;
  pageSize?: number;
  now?: Date;
}

/**
 * Búsqueda server-side con el índice de texto. Combina la visibilidad con
 * `$text` mediante `$and` para que nunca devuelva borradores, programadas
 * futuras ni archivadas. Ordena por relevancia y desempata por fecha.
 */
export async function searchVisiblePosts(
  db: Db,
  options: SearchPostsOptions,
): Promise<PaginatedPosts> {
  const { posts } = getCollections(db);
  const now = options.now ?? new Date();
  const { page, pageSize } = pageParams(options);
  const filter: Filter<PostDoc> = {
    $and: [
      visibleFilter(now),
      { $text: { $search: options.query, $language: 'none', $diacriticSensitive: false } },
    ],
  };

  const [documents, total] = await Promise.all([
    posts
      .find(filter, { projection: { score: { $meta: 'textScore' } } })
      .sort({ score: { $meta: 'textScore' }, publishedAt: -1 })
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

export interface TagSitemapEntry {
  slug: string;
  label: string;
  updatedAt: Date;
}

export interface SeriesSitemapEntry {
  slug: string;
  title: string;
  updatedAt: Date;
}

export interface VisibleTaxonomy {
  tags: TagSitemapEntry[];
  series: SeriesSitemapEntry[];
}

/** Solo las etiquetas y series con al menos una entrada visible entran al sitemap. */
export async function listVisibleTaxonomyEntries(
  db: Db,
  now: Date = new Date(),
): Promise<VisibleTaxonomy> {
  const { posts } = getCollections(db);

  const [tagRows, seriesRows] = await Promise.all([
    posts
      .aggregate<{ _id: string; label: string; updatedAt: Date }>([
        { $match: visibleFilter(now) },
        { $unwind: '$tags' },
        {
          $group: {
            _id: '$tags.slug',
            label: { $first: '$tags.label' },
            updatedAt: { $max: '$updatedAt' },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    posts
      .aggregate<{ _id: string; title: string; updatedAt: Date }>([
        { $match: { $and: [visibleFilter(now), { 'series.slug': { $exists: true } }] } },
        {
          $group: {
            _id: '$series.slug',
            title: { $first: '$series.title' },
            updatedAt: { $max: '$updatedAt' },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
  ]);

  return {
    tags: tagRows.map((row) => ({ slug: row._id, label: row.label, updatedAt: row.updatedAt })),
    series: seriesRows.map((row) => ({
      slug: row._id,
      title: row.title,
      updatedAt: row.updatedAt,
    })),
  };
}

export interface TagSuggestion {
  slug: string;
  label: string;
  count: number;
}

export const TAG_SUGGESTIONS_LIMIT = 50;

/** Etiquetas usadas en el archivo, ordenadas por frecuencia, para el panel. */
export async function listTagSuggestions(db: Db): Promise<TagSuggestion[]> {
  const { posts } = getCollections(db);
  const rows = await posts
    .aggregate<{ _id: string; label: string; count: number }>([
      { $match: { 'tags.0': { $exists: true } } },
      { $unwind: '$tags' },
      {
        $group: {
          _id: '$tags.slug',
          label: { $first: '$tags.label' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, label: 1 } },
      { $limit: TAG_SUGGESTIONS_LIMIT },
    ])
    .toArray();

  return rows.map((row) => ({ slug: row._id, label: row.label, count: row.count }));
}

export interface SeriesOption {
  slug: string;
  title: string;
}

/** Series ya creadas para que el formulario de una entrada las reutilice. */
export async function listSeriesOptions(db: Db): Promise<SeriesOption[]> {
  const { posts } = getCollections(db);
  const rows = await posts
    .aggregate<{ _id: string; title: string }>([
      { $match: { 'series.slug': { $exists: true } } },
      { $group: { _id: '$series.slug', title: { $first: '$series.title' } } },
      { $sort: { title: 1 } },
    ])
    .toArray();

  return rows.map((row) => ({ slug: row._id, title: row.title }));
}

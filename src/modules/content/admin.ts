import { ObjectId, type Db, type Filter } from 'mongodb';
import {
  getCollections,
  type CaseStudyMetadata,
  type PostDoc,
  type PostSeries,
  type PostStatus,
  type PostTag,
  type PostType,
} from '@/db/collections';

export const ADMIN_PAGE_SIZE = 20;

export const POST_STATUSES = ['draft', 'scheduled', 'published', 'archived'] as const;
export const POST_TYPES = ['article', 'case_study', 'deep_dive'] as const;

export type AdminStatusFilter = PostStatus | 'all';
export type AdminTypeFilter = PostType | 'all';

const STATUS_VALUES = new Set<string>(POST_STATUSES);
const TYPE_VALUES = new Set<string>(POST_TYPES);

export interface AdminPostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  postType: PostType;
  status: PostStatus;
  featured: boolean;
  coverImage?: string;
  publishedAt?: Date;
  updatedAt: Date;
}

export interface AdminPostDetail extends AdminPostSummary {
  content: unknown[];
  contentSchemaVersion: number;
  caseStudy?: CaseStudyMetadata;
  tags: PostTag[];
  series?: PostSeries;
  createdAt: Date;
}

export interface AdminPostCounts {
  all: number;
  draft: number;
  scheduled: number;
  published: number;
  archived: number;
}

export interface AdminPostFilters {
  status?: AdminStatusFilter;
  postType?: AdminTypeFilter;
}

export interface AdminPostListOptions extends AdminPostFilters {
  page?: number;
  pageSize?: number;
}

export interface AdminPostList {
  items: AdminPostSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: AdminPostCounts;
  filters: {
    status: AdminStatusFilter;
    postType: AdminTypeFilter;
  };
}

/** Acepta valores repetidos de la URL y normaliza cualquier valor desconocido a `all`. */
export function parseStatusFilter(value: string | string[] | undefined): AdminStatusFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && STATUS_VALUES.has(raw) ? (raw as PostStatus) : 'all';
}

export function parseTypeFilter(value: string | string[] | undefined): AdminTypeFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && TYPE_VALUES.has(raw) ? (raw as PostType) : 'all';
}

function toSummary(post: PostDoc): AdminPostSummary {
  return {
    id: post._id.toString(),
    slug: post.currentSlug,
    title: post.title,
    excerpt: post.excerpt,
    postType: post.postType,
    status: post.status,
    featured: post.featured === true,
    coverImage: post.coverImage,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
  };
}

function toDetail(post: PostDoc): AdminPostDetail {
  return {
    ...toSummary(post),
    content: post.content,
    contentSchemaVersion: post.contentSchemaVersion,
    ...(post.caseStudy ? { caseStudy: post.caseStudy } : {}),
    tags: post.tags ?? [],
    ...(post.series ? { series: post.series } : {}),
    createdAt: post.createdAt,
  };
}

/**
 * Listado editorial: incluye todos los estados, cuenta por estado y aplica
 * filtros de estado y tipo. La paginación evita cargar cuerpos completos.
 */
export async function listAdminPosts(
  db: Db,
  options: AdminPostListOptions = {},
): Promise<AdminPostList> {
  const { posts } = getCollections(db);
  const status = options.status ?? 'all';
  const postType = options.postType ?? 'all';
  const page = Math.max(1, Math.trunc(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.trunc(options.pageSize ?? ADMIN_PAGE_SIZE)));
  const typeFilter: Filter<PostDoc> = postType === 'all' ? {} : { postType };
  const filter: Filter<PostDoc> = status === 'all' ? typeFilter : { ...typeFilter, status };

  const [documents, total, allCount, countsByStatus] = await Promise.all([
    posts
      .find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    posts.countDocuments(filter),
    posts.countDocuments(typeFilter),
    Promise.all(POST_STATUSES.map((item) => posts.countDocuments({ ...typeFilter, status: item }))),
  ]);

  const counts: AdminPostCounts = {
    all: allCount,
    draft: countsByStatus[0] ?? 0,
    scheduled: countsByStatus[1] ?? 0,
    published: countsByStatus[2] ?? 0,
    archived: countsByStatus[3] ?? 0,
  };

  return {
    items: documents.map(toSummary),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
    counts,
    filters: { status, postType },
  };
}

export async function findAdminPostById(db: Db, id: string): Promise<AdminPostDetail | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  const { posts } = getCollections(db);
  const post = await posts.findOne({ _id: new ObjectId(id) });

  return post ? toDetail(post) : null;
}

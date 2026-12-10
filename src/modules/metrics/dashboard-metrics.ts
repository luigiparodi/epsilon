import type { Db, Document, ObjectId } from 'mongodb';
import { COLLECTIONS, getCollections, type PostStatus, type PostType } from '@/db/collections';
import { POST_STATUS_LABELS, POST_TYPE_LABELS } from '@/modules/content/labels';

const DAY_MS = 24 * 60 * 60 * 1_000;

/** Ventana de los gráficos: doce meses, incluido el mes en curso. */
export const METRICS_MONTHS = 12;
export const TOP_POSTS_LIMIT = 5;

const MONTH_LABELS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

export interface MonthPoint {
  /** Clave `YYYY-MM` en la zona del sitio. */
  month: string;
  /** Etiqueta corta para el eje, por ejemplo `ene 26`. */
  label: string;
  value: number;
}

export interface MetricSlice<Key extends string = string> {
  key: Key;
  label: string;
  value: number;
}

export interface TopPostMetric {
  id: string;
  title: string;
  slug: string;
  comments: number;
}

export interface DashboardMetrics {
  generatedAt: Date;
  totals: {
    published: number;
    scheduled: number;
    drafts: number;
    archived: number;
    members: number;
    activeSessions: number;
    visibleComments: number;
    hiddenComments: number;
    /** Comentarios no eliminados: visibles más ocultos. */
    comments: number;
  };
  current: {
    publications: number;
    comments: number;
    members: number;
  };
  publications: MonthPoint[];
  comments: MonthPoint[];
  members: MonthPoint[];
  byStatus: MetricSlice<PostStatus>[];
  byType: MetricSlice<PostType>[];
  topPosts: TopPostMetric[];
}

interface MonthBucket {
  key: string;
  label: string;
  year: number;
  month: number;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function zonedYearMonth(date: Date, timeZone: string): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    timeZone,
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? '0');

  return { year: part('year'), month: part('month') };
}

/** Clave de mes (`YYYY-MM`) del instante dado en la zona horaria del sitio. */
export function monthKey(date: Date, timeZone: string): string {
  const { year, month } = zonedYearMonth(date, timeZone);
  return `${year}-${pad(month)}`;
}

/**
 * Meses consecutivos hasta el actual, en orden cronológico. Se calculan sobre
 * UTC para que el eje no dependa de la zona del servidor; la pertenencia de
 * cada dato a un mes sí se resuelve con la zona del sitio en MongoDB.
 */
export function buildMonthBuckets(
  now: Date,
  timeZone: string,
  months: number = METRICS_MONTHS,
): MonthBucket[] {
  const safeMonths = Math.max(1, Math.trunc(months));
  const { year, month } = zonedYearMonth(now, timeZone);
  const buckets: MonthBucket[] = [];

  for (let offset = safeMonths - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(Date.UTC(year, month - 1 - offset, 1));
    const cursorYear = cursor.getUTCFullYear();
    const cursorMonth = cursor.getUTCMonth() + 1;

    buckets.push({
      key: `${cursorYear}-${pad(cursorMonth)}`,
      label: `${MONTH_LABELS[cursorMonth - 1]} ${String(cursorYear).slice(2)}`,
      year: cursorYear,
      month: cursorMonth,
    });
  }

  return buckets;
}

/** Completa la serie con ceros para que todos los meses tengan una barra. */
export function fillMonthSeries(
  buckets: readonly MonthBucket[],
  counts: Map<string, number>,
): MonthPoint[] {
  return buckets.map((bucket) => ({
    month: bucket.key,
    label: bucket.label,
    value: counts.get(bucket.key) ?? 0,
  }));
}

async function monthlyCounts(
  db: Db,
  collection: string,
  dateField: string,
  match: Document,
  timeZone: string,
  since: Date,
): Promise<Map<string, number>> {
  const document = await db
    .collection(collection)
    .aggregate<{ _id: string; value: number }>([
      { $match: { ...match, [dateField]: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: `$${dateField}`,
              timezone: timeZone,
            },
          },
          value: { $sum: 1 },
        },
      },
    ])
    .toArray();

  return new Map(document.map((item) => [item._id, item.value]));
}

async function groupCounts(
  db: Db,
  collection: string,
  field: string,
): Promise<Map<string, number>> {
  const document = await db
    .collection(collection)
    .aggregate<{ _id: string; value: number }>([
      { $group: { _id: `$${field}`, value: { $sum: 1 } } },
    ])
    .toArray();

  return new Map(document.map((item) => [item._id, item.value]));
}

function slicesFrom<Key extends string>(
  keys: readonly Key[],
  labels: Record<Key, string>,
  counts: Map<string, number>,
): MetricSlice<Key>[] {
  return keys.map((key) => ({
    key,
    label: labels[key],
    value: counts.get(key) ?? 0,
  }));
}

async function topPostsByComments(db: Db): Promise<TopPostMetric[]> {
  const { comments, posts } = getCollections(db);
  const ranking = await comments
    .aggregate<{ _id: ObjectId; value: number }>([
      { $match: { status: 'visible' } },
      { $group: { _id: '$postId', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: TOP_POSTS_LIMIT },
    ])
    .toArray();

  if (ranking.length === 0) {
    return [];
  }

  const documents = await posts
    .find(
      { _id: { $in: ranking.map((item) => item._id) } },
      { projection: { title: 1, currentSlug: 1 } },
    )
    .toArray();
  const byId = new Map(documents.map((post) => [post._id.toString(), post]));

  return ranking.flatMap((item) => {
    const post = byId.get(item._id.toString());

    return post
      ? [
          {
            id: item._id.toString(),
            title: post.title,
            slug: post.currentSlug,
            comments: item.value,
          },
        ]
      : [];
  });
}

/**
 * Métricas del panel calculadas solo con MongoDB: publicaciones, comentarios y
 * miembros de los últimos doce meses, más el estado actual del contenido.
 * No hay analítica externa, cookies de seguimiento ni datos de terceros.
 */
export async function getDashboardMetrics(
  db: Db,
  options: { now?: Date; timeZone?: string; months?: number } = {},
): Promise<DashboardMetrics> {
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? 'UTC';
  const buckets = buildMonthBuckets(now, timeZone, options.months ?? METRICS_MONTHS);
  const first = buckets[0]!;
  // Margen de dos días para cubrir zonas con desfase respecto de UTC; el
  // agrupamiento real ya se hace con la zona del sitio.
  const since = new Date(Date.UTC(first.year, first.month - 1, 1) - 2 * DAY_MS);
  const currentKey = buckets[buckets.length - 1]?.key ?? monthKey(now, timeZone);

  const { accounts, comments, posts, sessions } = getCollections(db);

  const [
    publicationCounts,
    commentCounts,
    memberCounts,
    statusCounts,
    typeCounts,
    topPosts,
    published,
    scheduled,
    drafts,
    archived,
    members,
    activeSessions,
    visibleComments,
    hiddenComments,
  ] = await Promise.all([
    monthlyCounts(
      db,
      COLLECTIONS.posts,
      'publishedAt',
      { status: 'published' },
      timeZone,
      since,
    ),
    monthlyCounts(
      db,
      COLLECTIONS.comments,
      'createdAt',
      { status: { $ne: 'deleted' } },
      timeZone,
      since,
    ),
    monthlyCounts(db, COLLECTIONS.accounts, 'createdAt', { role: 'member' }, timeZone, since),
    groupCounts(db, COLLECTIONS.posts, 'status'),
    groupCounts(db, COLLECTIONS.posts, 'postType'),
    topPostsByComments(db),
    posts.countDocuments({ status: 'published' }),
    posts.countDocuments({ status: 'scheduled' }),
    posts.countDocuments({ status: 'draft' }),
    posts.countDocuments({ status: 'archived' }),
    accounts.countDocuments({ role: 'member', status: 'active' }),
    sessions.countDocuments({ revokedAt: { $exists: false }, expiresAt: { $gt: now } }),
    comments.countDocuments({ status: 'visible' }),
    comments.countDocuments({ status: 'hidden' }),
  ]);

  return {
    generatedAt: now,
    totals: {
      published,
      scheduled,
      drafts,
      archived,
      members,
      activeSessions,
      visibleComments,
      hiddenComments,
      comments: visibleComments + hiddenComments,
    },
    current: {
      publications: publicationCounts.get(currentKey) ?? 0,
      comments: commentCounts.get(currentKey) ?? 0,
      members: memberCounts.get(currentKey) ?? 0,
    },
    publications: fillMonthSeries(buckets, publicationCounts),
    comments: fillMonthSeries(buckets, commentCounts),
    members: fillMonthSeries(buckets, memberCounts),
    byStatus: slicesFrom(
      ['published', 'scheduled', 'draft', 'archived'] as const,
      POST_STATUS_LABELS,
      statusCounts,
    ),
    byType: slicesFrom(
      ['article', 'deep_dive', 'case_study'] as const,
      POST_TYPE_LABELS,
      typeCounts,
    ),
    topPosts,
  };
}

import type { CreateIndexesOptions, Db, IndexSpecification } from 'mongodb';
import { COLLECTIONS } from './collections.ts';

export interface IndexSpec {
  collection: string;
  keys: IndexSpecification;
  options: CreateIndexesOptions & { name: string };
}

/**
 * Fuente única de los índices. Los nombres son explícitos para que una migración
 * pueda verificar su existencia sin depender del nombre autogenerado por MongoDB.
 */
export const INDEX_SPECS: readonly IndexSpec[] = [
  {
    collection: COLLECTIONS.accounts,
    keys: { emailKey: 1 },
    options: {
      name: 'accounts_emailKey_unique',
      unique: true,
      // La eliminación debe hacer `$unset` de `emailKey`, no asignar `null`:
      // un `null` explícito sigue entrando en el índice parcial y colisiona.
      partialFilterExpression: { emailKey: { $exists: true } },
    },
  },
  {
    collection: COLLECTIONS.accounts,
    keys: { role: 1 },
    options: {
      name: 'accounts_single_admin',
      unique: true,
      partialFilterExpression: { role: 'admin' },
    },
  },
  {
    collection: COLLECTIONS.accounts,
    keys: { role: 1, createdAt: -1 },
    options: { name: 'accounts_role_createdAt' },
  },
  {
    collection: COLLECTIONS.sessions,
    keys: { tokenHash: 1 },
    options: { name: 'sessions_tokenHash_unique', unique: true },
  },
  {
    collection: COLLECTIONS.sessions,
    keys: { accountId: 1 },
    options: { name: 'sessions_accountId' },
  },
  {
    collection: COLLECTIONS.sessions,
    keys: { expiresAt: 1 },
    options: { name: 'sessions_expiresAt_ttl', expireAfterSeconds: 0 },
  },
  {
    collection: COLLECTIONS.posts,
    keys: { currentSlug: 1 },
    options: { name: 'posts_currentSlug_unique', unique: true },
  },
  {
    collection: COLLECTIONS.posts,
    keys: { status: 1, publishedAt: -1 },
    options: { name: 'posts_status_publishedAt' },
  },
  {
    collection: COLLECTIONS.posts,
    keys: { postType: 1, publishedAt: -1 },
    options: { name: 'posts_postType_publishedAt' },
  },
  {
    collection: COLLECTIONS.posts,
    keys: { featured: 1, publishedAt: -1 },
    options: {
      name: 'posts_featured_publishedAt',
      partialFilterExpression: { featured: true },
    },
  },
  {
    // Archivo por etiqueta: filtra por slug y recorre por fecha de publicación.
    collection: COLLECTIONS.posts,
    keys: { 'tags.slug': 1, publishedAt: -1 },
    options: { name: 'posts_tags_slug_publishedAt' },
  },
  {
    // Una serie no puede repetir número de parte, ni siquiera entre borradores.
    collection: COLLECTIONS.posts,
    keys: { 'series.slug': 1, 'series.order': 1 },
    options: {
      name: 'posts_series_slug_order',
      unique: true,
      partialFilterExpression: { 'series.slug': { $exists: true } },
    },
  },
  {
    // Único índice de texto de la colección: título y resumen pesan más que el
    // cuerpo plano. Sin stemmer: con `spanish` el plegado de diacríticos deja de
    // ser uniforme («taxonomia» no encontraba «taxonomía»); con `none` ambas
    // variantes coinciden siempre.
    collection: COLLECTIONS.posts,
    keys: { title: 'text', excerpt: 'text', searchText: 'text' },
    options: {
      name: 'posts_search_text',
      weights: { title: 10, excerpt: 5, searchText: 1 },
      default_language: 'none',
    },
  },
  {
    collection: COLLECTIONS.slugs,
    keys: { slug: 1 },
    options: { name: 'slugs_slug_unique', unique: true },
  },
  {
    collection: COLLECTIONS.slugs,
    keys: { postId: 1 },
    options: { name: 'slugs_postId' },
  },
  {
    collection: COLLECTIONS.loginAttempts,
    keys: { key: 1, windowStart: 1 },
    options: { name: 'loginAttempts_key_windowStart_unique', unique: true },
  },
  {
    collection: COLLECTIONS.loginAttempts,
    keys: { expiresAt: 1 },
    options: { name: 'loginAttempts_expiresAt_ttl', expireAfterSeconds: 0 },
  },
  {
    collection: COLLECTIONS.accountEvents,
    keys: { type: 1, createdAt: -1 },
    options: { name: 'accountEvents_type_createdAt' },
  },
  {
    collection: COLLECTIONS.accountEvents,
    keys: { accountId: 1, createdAt: -1 },
    options: { name: 'accountEvents_accountId_createdAt' },
  },
  {
    collection: COLLECTIONS.comments,
    keys: { postId: 1, depth: 1, status: 1, createdAt: -1 },
    options: { name: 'comments_post_depth_status_createdAt' },
  },
  {
    collection: COLLECTIONS.comments,
    keys: { parentId: 1, createdAt: 1 },
    options: {
      name: 'comments_parentId_createdAt',
      partialFilterExpression: { parentId: { $exists: true } },
    },
  },
  {
    collection: COLLECTIONS.comments,
    keys: { authorId: 1, createdAt: -1 },
    options: { name: 'comments_authorId_createdAt' },
  },
  {
    collection: COLLECTIONS.comments,
    keys: { postId: 1, createdAt: -1 },
    options: { name: 'comments_postId_createdAt' },
  },
  {
    // Serie mensual y moderación: filtra por estado y recorre por fecha.
    collection: COLLECTIONS.comments,
    keys: { status: 1, createdAt: -1 },
    options: { name: 'comments_status_createdAt' },
  },
  {
    collection: COLLECTIONS.rateLimits,
    keys: { key: 1, windowStart: 1 },
    options: { name: 'rateLimits_key_windowStart_unique', unique: true },
  },
  {
    collection: COLLECTIONS.rateLimits,
    keys: { expiresAt: 1 },
    options: { name: 'rateLimits_expiresAt_ttl', expireAfterSeconds: 0 },
  },
  {
    collection: COLLECTIONS.previewTokens,
    keys: { tokenHash: 1 },
    options: { name: 'previewTokens_tokenHash_unique', unique: true },
  },
  {
    collection: COLLECTIONS.previewTokens,
    keys: { postId: 1, createdAt: -1 },
    options: { name: 'previewTokens_postId_createdAt' },
  },
  {
    collection: COLLECTIONS.previewTokens,
    keys: { expiresAt: 1 },
    options: { name: 'previewTokens_expiresAt_ttl', expireAfterSeconds: 0 },
  },
];

export async function ensureIndexes(db: Db): Promise<void> {
  for (const spec of INDEX_SPECS) {
    await db.collection(spec.collection).createIndex(spec.keys, spec.options);
  }
}

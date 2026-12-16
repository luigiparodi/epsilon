import { createHash, randomBytes } from 'node:crypto';
import { ObjectId, type Db } from 'mongodb';
import { getCollections, type PostDoc } from '@/db/collections';
import type { PostDetail } from './repository';

/** Los enlaces duran una semana; el TTL de `expiresAt` limpia los vencidos. */
export const PREVIEW_TOKEN_TTL_DAYS = 7;
const PREVIEW_TOKEN_TTL_MS = PREVIEW_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1_000;

export interface PreviewTokenSummary {
  id: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface CreatedPreviewLink {
  id: string;
  /** Token en claro; solo se devuelve al crearlo, nunca se guarda. */
  token: string;
  expiresAt: Date;
}

/** Resultado serializable que consume el panel de vista previa. */
export type PreviewLinkState =
  | { ok: true; url: string; expiresAt: string }
  | { ok: false; error: string };

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function toDetail(post: PostDoc): PostDetail {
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
    content: post.content,
    contentSchemaVersion: post.contentSchemaVersion,
    updatedAt: post.updatedAt,
  };
}

/**
 * Crea un enlace de vista previa para una entrada, sea borrador, programada o
 * publicada. Guarda solo el hash del token y devuelve el valor en claro una
 * única vez.
 */
export async function createPreviewLink(
  db: Db,
  input: { postId: ObjectId; createdBy: ObjectId; now?: Date },
): Promise<CreatedPreviewLink | null> {
  const { posts, previewTokens } = getCollections(db);
  const now = input.now ?? new Date();
  const post = await posts.findOne({ _id: input.postId }, { projection: { _id: 1 } });

  if (!post) {
    return null;
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + PREVIEW_TOKEN_TTL_MS);
  const id = new ObjectId();

  await previewTokens.insertOne({
    _id: id,
    postId: input.postId,
    createdBy: input.createdBy,
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt,
  });

  return { id: id.toString(), token, expiresAt };
}

/**
 * Devuelve la entrada de un token vigente. Un token revocado, vencido o
 * desconocido no resuelve nada; tampoco revela si la entrada existe.
 */
export async function resolvePreviewToken(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<PostDetail | null> {
  if (!token || token.length < 20 || token.length > 200) {
    return null;
  }

  const { posts, previewTokens } = getCollections(db);
  const record = await previewTokens.findOne({
    tokenHash: hashToken(token),
    revokedAt: { $exists: false },
    expiresAt: { $gt: now },
  });

  if (!record) {
    return null;
  }

  const post = await posts.findOne({ _id: record.postId });

  return post ? toDetail(post) : null;
}

/** Enlaces vigentes de una entrada, para mostrarlos en el panel. */
export async function listActivePreviewTokens(
  db: Db,
  postId: ObjectId,
  now: Date = new Date(),
): Promise<PreviewTokenSummary[]> {
  const { previewTokens } = getCollections(db);
  const records = await previewTokens
    .find(
      { postId, revokedAt: { $exists: false }, expiresAt: { $gt: now } },
      { projection: { createdAt: 1, expiresAt: 1 } },
    )
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

  return records.map((record) => ({
    id: record._id.toString(),
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
  }));
}

/** Revoca un enlace propio de la entrada; devuelve falso si ya no existe. */
export async function revokePreviewToken(
  db: Db,
  input: { postId: ObjectId; tokenId: ObjectId; now?: Date },
): Promise<boolean> {
  const { previewTokens } = getCollections(db);
  const result = await previewTokens.updateOne(
    { _id: input.tokenId, postId: input.postId, revokedAt: { $exists: false } },
    { $set: { revokedAt: input.now ?? new Date() } },
  );

  return result.matchedCount > 0;
}

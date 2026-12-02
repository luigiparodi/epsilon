import { MongoServerError, ObjectId, type Db } from 'mongodb';
import { getCollections } from '@/db/collections';
import type { PostMetadata } from './post-metadata';
import { RICH_CONTENT_SCHEMA_VERSION } from './rich-blocks';
import { renamePostSlug } from './slugs';

export type CreatePostResult =
  | { ok: true; id: string; slug: string }
  | { ok: false; reason: 'slug_taken' };

/**
 * Crea un borrador y reserva su slug en la misma transacción. El contenido
 * queda vacío hasta que el editor de bloques lo complete.
 */
export async function createPost(
  db: Db,
  input: { authorId: ObjectId; metadata: PostMetadata; now?: Date },
): Promise<CreatePostResult> {
  const now = input.now ?? new Date();
  const postId = new ObjectId();
  const session = db.client.startSession();

  try {
    const taken = await session.withTransaction(async () => {
      const { posts, slugs } = getCollections(db);
      const existing = await slugs.findOne({ slug: input.metadata.slug }, { session });

      if (existing) {
        return true;
      }

      await posts.insertOne(
        {
          _id: postId,
          authorId: input.authorId,
          currentSlug: input.metadata.slug,
          title: input.metadata.title,
          excerpt: input.metadata.excerpt,
          postType: input.metadata.postType,
          status: 'draft',
          content: [],
          contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );

      await slugs.insertOne(
        {
          _id: new ObjectId(),
          slug: input.metadata.slug,
          postId,
          kind: 'current',
          createdAt: now,
        },
        { session },
      );

      return false;
    });

    if (taken) {
      return { ok: false, reason: 'slug_taken' };
    }

    return { ok: true, id: postId.toString(), slug: input.metadata.slug };
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, reason: 'slug_taken' };
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export type UpdatePostMetadataResult =
  | { ok: true; slug: string; slugChanged: boolean }
  | { ok: false; reason: 'not_found' | 'slug_taken' | 'invalid_slug'; message?: string };

/**
 * Actualiza los metadatos de una entrada. Si cambia el slug, delega en
 * `renamePostSlug`, que conserva el anterior como histórico y rechaza colisiones.
 */
export async function updatePostMetadata(
  db: Db,
  input: { postId: ObjectId; metadata: PostMetadata; now?: Date },
): Promise<UpdatePostMetadataResult> {
  const { posts } = getCollections(db);
  const now = input.now ?? new Date();
  const post = await posts.findOne({ _id: input.postId });

  if (!post) {
    return { ok: false, reason: 'not_found' };
  }

  const slugChanged = post.currentSlug !== input.metadata.slug;

  if (slugChanged) {
    const renamed = await renamePostSlug(db, {
      postId: input.postId,
      slug: input.metadata.slug,
      now,
    });

    if (!renamed.ok) {
      if (renamed.reason === 'taken') {
        return { ok: false, reason: 'slug_taken' };
      }

      if (renamed.reason === 'invalid') {
        return { ok: false, reason: 'invalid_slug', message: renamed.message };
      }

      return { ok: false, reason: 'not_found' };
    }
  }

  await posts.updateOne(
    { _id: input.postId },
    {
      $set: {
        title: input.metadata.title,
        excerpt: input.metadata.excerpt,
        postType: input.metadata.postType,
        currentSlug: input.metadata.slug,
        updatedAt: now,
      },
    },
  );

  return { ok: true, slug: input.metadata.slug, slugChanged };
}

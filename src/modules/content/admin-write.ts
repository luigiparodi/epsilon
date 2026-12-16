import { MongoServerError, ObjectId, type Db, type UpdateFilter } from 'mongodb';
import { getCollections, type PostDoc, type PostStatus } from '@/db/collections';
import type { PostMetadata } from './post-metadata';
import {
  countRenderableBlocks,
  decidePublication,
  type PublicationAction,
} from './publication';
import { isVisible } from './repository';
import { RICH_CONTENT_SCHEMA_VERSION, richContentSchema } from './rich-blocks';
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
          coverImage: input.metadata.coverImage,
          ...(input.metadata.caseStudy ? { caseStudy: input.metadata.caseStudy } : {}),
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
        coverImage: input.metadata.coverImage,
        currentSlug: input.metadata.slug,
        ...(input.metadata.caseStudy ? { caseStudy: input.metadata.caseStudy } : {}),
        updatedAt: now,
      },
      // Cambiar un caso a artículo elimina su ficha de portafolio.
      ...(input.metadata.caseStudy ? {} : { $unset: { caseStudy: '' } }),
    } as UpdateFilter<PostDoc>,
  );

  return { ok: true, slug: input.metadata.slug, slugChanged };
}

export type UpdatePostContentResult =
  | { ok: true; blockCount: number }
  | { ok: false; reason: 'invalid'; message: string }
  | { ok: false; reason: 'not_found' };

/**
 * Guarda el cuerpo de una entrada. Valida con el esquema v2 en el servidor:
 * el editor del cliente no es la única defensa.
 */
export async function updatePostContent(
  db: Db,
  input: { postId: ObjectId; content: unknown; now?: Date },
): Promise<UpdatePostContentResult> {
  let content: unknown[];

  // Los borradores recién creados viven con contenido vacío hasta que el
  // editor guarda el primer bloque.
  if (Array.isArray(input.content) && input.content.length === 0) {
    content = [];
  } else {
    const parsed = richContentSchema.safeParse(input.content);

    if (!parsed.success) {
      return {
        ok: false,
        reason: 'invalid',
        message: parsed.error.issues[0]?.message ?? 'El contenido no es válido.',
      };
    }

    content = parsed.data;
  }

  const result = await getCollections(db).posts.updateOne(
    { _id: input.postId },
    {
      $set: {
        content,
        contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
        updatedAt: input.now ?? new Date(),
      },
    },
  );

  if (result.matchedCount === 0) {
    return { ok: false, reason: 'not_found' };
  }

  return { ok: true, blockCount: content.length };
}

export type DeleteDraftResult =
  | { ok: true; slug: string }
  | { ok: false; reason: 'not_found' | 'not_draft' };

/**
 * Elimina un borrador y todos sus slugs en una sola transacción. Solo los
 * borradores se pueden eliminar: una entrada publicada, programada o archivada
 * debe despublicarse o restaurarse primero. Al borrar, sus URL quedan libres.
 */
export async function deleteDraftPost(
  db: Db,
  input: { postId: ObjectId },
): Promise<DeleteDraftResult> {
  const session = db.client.startSession();

  try {
    return await session.withTransaction(async (): Promise<DeleteDraftResult> => {
      const { posts, slugs } = getCollections(db);
      const post = await posts.findOne({ _id: input.postId }, { session });

      if (!post) {
        return { ok: false, reason: 'not_found' };
      }

      if (post.status !== 'draft') {
        return { ok: false, reason: 'not_draft' };
      }

      await slugs.deleteMany({ postId: input.postId }, { session });
      const removed = await posts.deleteOne(
        { _id: input.postId, status: 'draft' },
        { session },
      );

      if (removed.deletedCount === 0) {
        return { ok: false, reason: 'not_found' };
      }

      return { ok: true, slug: post.currentSlug };
    });
  } finally {
    await session.endSession();
  }
}

export type ChangePostStatusResult =
  | { ok: true; status: PostStatus; publishedAt?: Date }
  | {
      ok: false;
      reason:
        | 'not_found'
        | 'invalid_transition'
        | 'empty_content'
        | 'missing_cover'
        | 'incomplete_case_study'
        | 'invalid_date';
    };

/**
 * Aplica una transición editorial y actualiza `publishedAt` según las reglas de
 * dominio. La validación de contenido se repite aquí porque el cliente no es la
 * única defensa.
 */
export async function changePostStatus(
  db: Db,
  input: {
    postId: ObjectId;
    action: PublicationAction;
    publishedAt?: Date;
    now?: Date;
  },
): Promise<ChangePostStatusResult> {
  const { posts } = getCollections(db);
  const now = input.now ?? new Date();
  const post = await posts.findOne({ _id: input.postId });

  if (!post) {
    return { ok: false, reason: 'not_found' };
  }

  const decision = decidePublication({
    action: input.action,
    currentStatus: post.status,
    currentPublishedAt: post.publishedAt,
    publishedAt: input.publishedAt,
    blockCount: countRenderableBlocks(post.content, post.contentSchemaVersion),
    coverImage: post.coverImage,
    postType: post.postType,
    caseStudy: post.caseStudy,
    now,
  });

  if (!decision.ok) {
    return decision;
  }

  const result = await posts.updateOne(
    { _id: input.postId },
    {
      $set: {
        status: decision.status,
        updatedAt: now,
        ...(decision.publishedAt ? { publishedAt: decision.publishedAt } : {}),
      },
      // Una entrada que deja de ser visible no puede seguir destacada.
      ...(decision.status !== 'published' ? { $unset: { featured: '' } } : {}),
    } as UpdateFilter<PostDoc>,
  );

  if (result.matchedCount === 0) {
    return { ok: false, reason: 'not_found' };
  }

  return {
    ok: true,
    status: decision.status,
    ...(decision.publishedAt ? { publishedAt: decision.publishedAt } : {}),
  };
}

export type SetFeaturedPostResult =
  | { ok: true; featured: boolean }
  | { ok: false; reason: 'not_found' | 'not_visible' };

/**
 * Marca una sola entrada como destacada. Solo se admiten entradas visibles
 * ahora mismo (publicadas o programadas cuya fecha ya pasó); al destacar una
 * nueva se quita la marca de la anterior en la misma transacción.
 */
export async function setFeaturedPost(
  db: Db,
  input: { postId: ObjectId; featured: boolean; now?: Date },
): Promise<SetFeaturedPostResult> {
  const now = input.now ?? new Date();
  const session = db.client.startSession();

  try {
    return await session.withTransaction(async (): Promise<SetFeaturedPostResult> => {
      const { posts } = getCollections(db);
      const post = await posts.findOne({ _id: input.postId }, { session });

      if (!post) {
        return { ok: false, reason: 'not_found' };
      }

      if (input.featured && !isVisible(post, now)) {
        return { ok: false, reason: 'not_visible' };
      }

      if (input.featured) {
        await posts.updateMany(
          { _id: { $ne: input.postId }, featured: true },
          { $unset: { featured: '' } },
          { session },
        );
      }

      const update: UpdateFilter<PostDoc> = {
        $set: {
          updatedAt: now,
          ...(input.featured ? { featured: true } : {}),
        },
        ...(input.featured ? {} : { $unset: { featured: '' } }),
      };

      await posts.updateOne({ _id: input.postId }, update, { session });

      return { ok: true, featured: input.featured };
    });
  } finally {
    await session.endSession();
  }
}

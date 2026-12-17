import { MongoServerError, ObjectId, type ClientSession, type Db, type UpdateFilter } from 'mongodb';
import {
  getCollections,
  type PostDoc,
  type PostSeries,
  type PostStatus,
  type PostTag,
} from '@/db/collections';
import type { PostMetadata } from './post-metadata';
import {
  countRenderableBlocks,
  decidePublication,
  type PublicationAction,
} from './publication';
import { isVisible } from './repository';
import { RICH_CONTENT_SCHEMA_VERSION, richContentSchema } from './rich-blocks';
import { buildSearchText } from './search-text';
import { renamePostSlug } from './slugs';
import { resolveCanonicalTags } from './tags';

/**
 * Reutiliza la etiqueta visible de otra entrada cuando el slug ya existe. La
 * búsqueda se hace entre todas las entradas, sin filtrar por estado: una
 * etiqueta de borrador también fija la forma canónica.
 */
async function canonicalizeTags(
  db: Db,
  tags: readonly PostTag[],
  options: { excludePostId?: ObjectId; session?: ClientSession } = {},
): Promise<PostTag[]> {
  if (tags.length === 0) {
    return [];
  }

  const { posts } = getCollections(db);
  const documents = await posts
    .find(
      {
        'tags.slug': { $in: tags.map((tag) => tag.slug) },
        ...(options.excludePostId ? { _id: { $ne: options.excludePostId } } : {}),
      },
      { projection: { tags: 1 }, sort: { createdAt: 1 }, session: options.session },
    )
    .toArray();

  return resolveCanonicalTags(
    tags,
    documents.flatMap((document) => document.tags ?? []),
  );
}

/** El título de una serie ya existente prevalece sobre el que llega del formulario. */
async function canonicalizeSeries(
  db: Db,
  series: PostSeries | undefined,
  options: { excludePostId?: ObjectId; session?: ClientSession } = {},
): Promise<PostSeries | undefined> {
  if (!series) {
    return undefined;
  }

  const { posts } = getCollections(db);
  const existing = await posts.findOne(
    {
      'series.slug': series.slug,
      ...(options.excludePostId ? { _id: { $ne: options.excludePostId } } : {}),
    },
    { projection: { series: 1 }, sort: { createdAt: 1 }, session: options.session },
  );
  const title = existing?.series?.title;

  return title ? { ...series, title } : series;
}

export type CreatePostResult =
  | { ok: true; id: string; slug: string }
  | { ok: false; reason: 'slug_taken' | 'series_order_taken' };

/**
 * El índice único de `series.slug + series.order` también se dispara cuando dos
 * partes de la misma serie reclaman el mismo número. Se distingue del choque de
 * slug para que el panel señale el campo correcto.
 */
function isSeriesOrderConflict(error: unknown): boolean {
  if (!(error instanceof MongoServerError) || error.code !== 11000) {
    return false;
  }

  const details = error as MongoServerError & {
    keyPattern?: Record<string, unknown>;
    keyValue?: Record<string, unknown>;
  };
  const keys = { ...details.keyPattern, ...details.keyValue };

  return (
    'series.slug' in keys ||
    'series.order' in keys ||
    error.message.includes('posts_series_slug_order')
  );
}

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

      const tags = await canonicalizeTags(db, input.metadata.tags ?? [], { session });
      const series = await canonicalizeSeries(db, input.metadata.series, { session });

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
          ...(tags.length > 0 ? { tags } : {}),
          ...(series ? { series } : {}),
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
    if (isSeriesOrderConflict(error)) {
      return { ok: false, reason: 'series_order_taken' };
    }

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
  | {
      ok: false;
      reason: 'not_found' | 'slug_taken' | 'series_order_taken' | 'invalid_slug';
      message?: string;
    };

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

  const tags = await canonicalizeTags(db, input.metadata.tags ?? [], {
    excludePostId: input.postId,
  });
  const series = await canonicalizeSeries(db, input.metadata.series, {
    excludePostId: input.postId,
  });
  const unset: Record<string, ''> = {};

  // Cambiar un caso a artículo elimina su ficha de portafolio; quitar la serie
  // o todas las etiquetas elimina el campo en lugar de guardar vacíos.
  if (!input.metadata.caseStudy) unset.caseStudy = '';
  if (!series) unset.series = '';
  if (tags.length === 0) unset.tags = '';

  try {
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
          ...(tags.length > 0 ? { tags } : {}),
          ...(series ? { series } : {}),
          updatedAt: now,
        },
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
      } as UpdateFilter<PostDoc>,
    );
  } catch (error) {
    if (isSeriesOrderConflict(error)) {
      return { ok: false, reason: 'series_order_taken' };
    }

    throw error;
  }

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
        // El texto indexable es derivado: se reconstruye en cada escritura.
        searchText: buildSearchText({
          content,
          contentSchemaVersion: RICH_CONTENT_SCHEMA_VERSION,
        }),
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

import { MongoServerError, ObjectId, type ClientSession, type Db } from 'mongodb';
import { getCollections } from '@/db/collections';
import { normalizeSlug, validateSlug } from './slug';

export interface SlugOwner {
  id: string;
  title: string;
  slug: string;
}

/**
 * Devuelve la entrada que posee un slug actual o histórico. Se usa para que un
 * conflicto editorial pueda enlazar a la entrada existente en lugar de dejar
 * al administrador adivinando cuál es.
 */
export async function findSlugOwner(db: Db, slug: string): Promise<SlugOwner | null> {
  const normalized = normalizeSlug(slug);
  const { slugs, posts } = getCollections(db);
  const slugDocument = await slugs.findOne({ slug: normalized });

  if (!slugDocument) {
    return null;
  }

  const post = await posts.findOne(
    { _id: slugDocument.postId },
    { projection: { title: 1, currentSlug: 1 } },
  );

  if (!post) {
    return null;
  }

  return {
    id: post._id.toString(),
    title: post.title,
    slug: post.currentSlug,
  };
}

export type ReserveSlugResult =
  | { ok: true; slug: string }
  | { ok: false; reason: 'invalid'; message: string }
  | { ok: false; reason: 'taken' }
  | { ok: false; reason: 'already_claimed' };

/**
 * Reserva el primer slug de una entrada. Si se pasa una sesión, la inserción
 * participa de la transacción del llamador (por ejemplo, al crear la entrada).
 */
export async function reserveSlug(
  db: Db,
  input: { postId: ObjectId; slug: string; now?: Date },
  session?: ClientSession,
): Promise<ReserveSlugResult> {
  const validation = validateSlug(input.slug);

  if (!validation.ok) {
    return { ok: false, reason: 'invalid', message: validation.message };
  }

  const { slugs } = getCollections(db);
  const alreadyClaimed = await slugs.findOne(
    { postId: input.postId, kind: 'current' },
    { session },
  );

  if (alreadyClaimed) {
    return { ok: false, reason: 'already_claimed' };
  }

  try {
    await slugs.insertOne(
      {
        _id: new ObjectId(),
        slug: validation.slug,
        postId: input.postId,
        kind: 'current',
        createdAt: input.now ?? new Date(),
      },
      { session },
    );

    return { ok: true, slug: validation.slug };
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, reason: 'taken' };
    }

    throw error;
  }
}

export type RenameSlugResult =
  | { ok: true; slug: string; changed: boolean }
  | { ok: false; reason: 'invalid'; message: string }
  | { ok: false; reason: 'taken' }
  | { ok: false; reason: 'not_found' };

/**
 * Cambia el slug actual de una entrada en una sola transacción: el anterior
 * queda como histórico y el nuevo pasa a ser el actual. Si el nuevo slug ya
 * pertenece a otra entrada, no se escribe nada.
 */
export async function renamePostSlug(
  db: Db,
  input: { postId: ObjectId; slug: string; now?: Date },
): Promise<RenameSlugResult> {
  const validation = validateSlug(input.slug);

  if (!validation.ok) {
    return { ok: false, reason: 'invalid', message: validation.message };
  }

  const nextSlug = validation.slug;
  const now = input.now ?? new Date();
  const session = db.client.startSession();

  try {
    return await session.withTransaction(async (): Promise<RenameSlugResult> => {
      const { posts, slugs } = getCollections(db);
      const post = await posts.findOne({ _id: input.postId }, { session });

      if (!post) {
        return { ok: false, reason: 'not_found' };
      }

      if (post.currentSlug === nextSlug) {
        return { ok: true, slug: nextSlug, changed: false };
      }

      const target = await slugs.findOne({ slug: nextSlug }, { session });

      if (target && !target.postId.equals(input.postId)) {
        return { ok: false, reason: 'taken' };
      }

      const current = await slugs.findOne(
        { postId: input.postId, kind: 'current' },
        { session },
      );

      if (current) {
        await slugs.updateOne(
          { _id: current._id },
          { $set: { kind: 'historical' } },
          { session },
        );
      } else {
        // Estado heredado sin documento de slug: conserva la redirección del
        // slug anterior en lugar de perderla.
        const previous = await slugs.findOne({ slug: post.currentSlug }, { session });

        if (!previous) {
          await slugs.insertOne(
            {
              _id: new ObjectId(),
              slug: post.currentSlug,
              postId: input.postId,
              kind: 'historical',
              createdAt: now,
            },
            { session },
          );
        }
      }

      if (target) {
        await slugs.updateOne(
          { _id: target._id },
          { $set: { kind: 'current' } },
          { session },
        );
      } else {
        await slugs.insertOne(
          {
            _id: new ObjectId(),
            slug: nextSlug,
            postId: input.postId,
            kind: 'current',
            createdAt: now,
          },
          { session },
        );
      }

      await posts.updateOne(
        { _id: input.postId },
        { $set: { currentSlug: nextSlug, updatedAt: now } },
        { session },
      );

      return { ok: true, slug: nextSlug, changed: true };
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, reason: 'taken' };
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

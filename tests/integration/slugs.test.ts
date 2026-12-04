import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getCollections, type PostDoc } from '@/db/collections';
import { ensureIndexes } from '@/db/indexes';
import { seedDatabase } from '@/db/seed';
import { findVisiblePostBySlug } from '@/modules/content/repository';
import { findSlugOwner, renamePostSlug, reserveSlug } from '@/modules/content/slugs';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-26T12:00:00.000Z');

describeWithDatabase('slugs', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await ensureIndexes(db);
    await seedDatabase(db, { adminEmail: 'admin@epsilon.test', adminPassword: 'dev-pass', now });
  });

  async function findPost(slug: string): Promise<PostDoc | null> {
    const { posts } = getCollections(db);
    return posts.findOne({ currentSlug: slug });
  }

  function draft(slug: string): PostDoc {
    return {
      _id: new ObjectId(),
      authorId: new ObjectId(),
      currentSlug: slug,
      title: 'Borrador de prueba',
      excerpt: 'Un borrador para probar slugs.',
      postType: 'article',
      status: 'draft',
      content: [{ type: 'paragraph', text: 'Contenido de prueba.' }],
      contentSchemaVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
  }

  describe('renamePostSlug', () => {
    it('renombra en transacción y marca el slug anterior como histórico', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      expect(post).not.toBeNull();

      const result = await renamePostSlug(db, {
        postId: post!._id,
        slug: 'Bienvenida al blog',
        now,
      });

      expect(result).toEqual({ ok: true, slug: 'bienvenida-al-blog', changed: true });

      const { slugs } = getCollections(db);
      const previous = await slugs.findOne({ slug: 'bienvenida-a-epsilon' });
      const next = await slugs.findOne({ slug: 'bienvenida-al-blog' });
      const updated = await findPost('bienvenida-al-blog');

      expect(previous?.kind).toBe('historical');
      expect(next?.kind).toBe('current');
      expect(updated?._id.equals(post!._id)).toBe(true);
    });

    it('resuelve el slug anterior como redirección histórica', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      await renamePostSlug(db, {
        postId: post!._id,
        slug: 'bienvenida-al-blog',
        now,
      });

      const resolution = await findVisiblePostBySlug(db, 'bienvenida-a-epsilon', now);

      expect(resolution?.historical).toBe(true);
      expect(resolution?.post.slug).toBe('bienvenida-al-blog');
    });

    it('rechaza el slug de otra entrada sin escribir cambios', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      const result = await renamePostSlug(db, {
        postId: post!._id,
        slug: 'arquitectura-de-la-plataforma',
        now,
      });

      expect(result).toEqual({ ok: false, reason: 'taken' });

      const unchanged = await findPost('bienvenida-a-epsilon');
      const { slugs } = getCollections(db);

      expect(unchanged?._id.equals(post!._id)).toBe(true);
      expect((await slugs.findOne({ slug: 'bienvenida-a-epsilon' }))?.kind).toBe('current');
      expect((await slugs.findOne({ slug: 'arquitectura-de-la-plataforma' }))?.kind).toBe(
        'current',
      );
    });

    it('rechaza slugs vacíos, largos o reservados', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      expect(
        await renamePostSlug(db, { postId: post!._id, slug: '¿?', now }),
      ).toMatchObject({ ok: false, reason: 'invalid' });
      expect(
        await renamePostSlug(db, { postId: post!._id, slug: 'admin', now }),
      ).toMatchObject({ ok: false, reason: 'invalid' });
      expect(
        await renamePostSlug(db, { postId: post!._id, slug: 'a'.repeat(81), now }),
      ).toMatchObject({ ok: false, reason: 'invalid' });
    });

    it('no hace nada si el slug es el mismo', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      const result = await renamePostSlug(db, {
        postId: post!._id,
        slug: 'Bienvenida a Epsilon',
        now,
      });

      expect(result).toEqual({
        ok: true,
        slug: 'bienvenida-a-epsilon',
        changed: false,
      });
    });

    it('permite volver a un slug histórico de la misma entrada', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      await renamePostSlug(db, { postId: post!._id, slug: 'bienvenida-al-blog', now });
      const result = await renamePostSlug(db, {
        postId: post!._id,
        slug: 'bienvenida-a-epsilon',
        now,
      });

      expect(result).toEqual({
        ok: true,
        slug: 'bienvenida-a-epsilon',
        changed: true,
      });

      const { slugs } = getCollections(db);

      expect((await slugs.findOne({ slug: 'bienvenida-a-epsilon' }))?.kind).toBe('current');
      expect((await slugs.findOne({ slug: 'bienvenida-al-blog' }))?.kind).toBe('historical');
    });

    it('devuelve not_found si la entrada no existe', async () => {
      const result = await renamePostSlug(db, {
        postId: new ObjectId(),
        slug: 'entrada-inexistente',
        now,
      });

      expect(result).toEqual({ ok: false, reason: 'not_found' });
    });
  });

  describe('reserveSlug', () => {
    it('reserva el slug dentro de una transacción de creación', async () => {
      const post = draft('borrador-sin-slug');
      const { posts } = getCollections(db);
      const session = db.client.startSession();
      let result: Awaited<ReturnType<typeof reserveSlug>> | undefined;

      try {
        await session.withTransaction(async () => {
          await posts.insertOne(post, { session });
          result = await reserveSlug(
            db,
            { postId: post._id, slug: 'Nuevo Post', now },
            session,
          );
        });
      } finally {
        await session.endSession();
      }

      expect(result).toEqual({ ok: true, slug: 'nuevo-post' });

      const { slugs } = getCollections(db);
      const reserved = await slugs.findOne({ slug: 'nuevo-post' });

      expect(reserved?.postId.equals(post._id)).toBe(true);
      expect(reserved?.kind).toBe('current');
    });

    it('rechaza un slug ya usado por otra entrada', async () => {
      const post = draft('borrador-nuevo');
      const { posts } = getCollections(db);

      await posts.insertOne(post);

      const result = await reserveSlug(db, {
        postId: post._id,
        slug: 'bienvenida-a-epsilon',
        now,
      });

      expect(result).toEqual({ ok: false, reason: 'taken' });
    });

    it('rechaza una segunda reserva para la misma entrada', async () => {
      const post = draft('borrador-nuevo');
      const { posts } = getCollections(db);

      await posts.insertOne(post);
      await reserveSlug(db, { postId: post._id, slug: 'primer-slug', now });
      const result = await reserveSlug(db, {
        postId: post._id,
        slug: 'segundo-slug',
        now,
      });

      expect(result).toEqual({ ok: false, reason: 'already_claimed' });
    });

    it('rechaza slugs inválidos', async () => {
      const post = draft('borrador-nuevo');
      const { posts } = getCollections(db);

      await posts.insertOne(post);

      expect(
        await reserveSlug(db, { postId: post._id, slug: 'api', now }),
      ).toMatchObject({ ok: false, reason: 'invalid' });
    });
  });

  describe('findSlugOwner', () => {
    it('devuelve la entrada dueña de un slug actual', async () => {
      const owner = await findSlugOwner(db, 'bienvenida-a-epsilon');

      expect(owner).toMatchObject({
        title: 'Bienvenida a Epsilon',
        slug: 'bienvenida-a-epsilon',
      });
      expect(owner?.id).toMatch(/^[0-9a-f]{24}$/);
    });

    it('resuelve también un slug histórico hacia la entrada actual', async () => {
      const post = await findPost('bienvenida-a-epsilon');

      await renamePostSlug(db, {
        postId: post!._id,
        slug: 'bienvenida-al-blog',
        now,
      });

      expect(await findSlugOwner(db, 'bienvenida-a-epsilon')).toMatchObject({
        title: 'Bienvenida a Epsilon',
        slug: 'bienvenida-al-blog',
      });
    });

    it('devuelve null cuando el slug está libre', async () => {
      expect(await findSlugOwner(db, 'slug-que-no-existe')).toBeNull();
    });
  });
});

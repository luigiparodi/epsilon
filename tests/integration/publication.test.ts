import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { getCollections } from '@/db/collections';
import { ensureIndexes } from '@/db/indexes';
import { seedDatabase } from '@/db/seed';
import { changePostStatus, createPost, updatePostContent } from '@/modules/content/admin-write';
import { findVisiblePostBySlug } from '@/modules/content/repository';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');
const future = new Date('2026-12-05T12:00:00.000Z');

describeWithDatabase('publicación de entradas', () => {
  let db: Db;
  let authorId: ObjectId;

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

    const admin = await getCollections(db).accounts.findOne({ emailKey: 'admin@epsilon.test' });
    authorId = admin?._id ?? new ObjectId();
  });

  async function postBySlug(slug: string) {
    const post = await getCollections(db).posts.findOne({ currentSlug: slug });

    if (!post) {
      throw new Error(`No existe la entrada ${slug}.`);
    }

    return post;
  }

  it('publica un borrador y lo hace visible en las rutas públicas', async () => {
    const slug = 'borrador-de-ejemplo';
    const draft = await postBySlug(slug);

    expect(await findVisiblePostBySlug(db, slug, now)).toBeNull();

    const result = await changePostStatus(db, {
      postId: draft._id,
      action: 'publish',
      now,
    });

    expect(result).toEqual({ ok: true, status: 'published', publishedAt: now });

    const visible = await findVisiblePostBySlug(db, slug, now);
    expect(visible?.post.status).toBe('published');
    expect(visible?.post.publishedAt).toEqual(now);
  });

  it('despublica una entrada publicada y deja de ser visible', async () => {
    const slug = 'bienvenida-a-epsilon';
    const published = await postBySlug(slug);

    expect(await findVisiblePostBySlug(db, slug, now)).not.toBeNull();

    const result = await changePostStatus(db, {
      postId: published._id,
      action: 'unpublish',
      now,
    });

    expect(result).toMatchObject({ ok: true, status: 'draft' });
    expect(await findVisiblePostBySlug(db, slug, now)).toBeNull();
    expect(await getCollections(db).posts.findOne({ _id: published._id })).toMatchObject({
      status: 'draft',
      publishedAt: published.publishedAt,
    });
  });

  it('programa una entrada y la vuelve visible al llegar la fecha', async () => {
    const slug = 'borrador-de-ejemplo';
    const draft = await postBySlug(slug);

    const result = await changePostStatus(db, {
      postId: draft._id,
      action: 'schedule',
      publishedAt: future,
      now,
    });

    expect(result).toEqual({ ok: true, status: 'scheduled', publishedAt: future });
    expect(await findVisiblePostBySlug(db, slug, now)).toBeNull();
    expect(
      await findVisiblePostBySlug(db, slug, new Date(future.getTime() + 1_000)),
    ).not.toBeNull();
  });

  it('rechaza programar en el pasado sin modificar la entrada', async () => {
    const draft = await postBySlug('borrador-de-ejemplo');

    const result = await changePostStatus(db, {
      postId: draft._id,
      action: 'schedule',
      publishedAt: now,
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'invalid_date' });
    expect(await getCollections(db).posts.findOne({ _id: draft._id })).toMatchObject({
      status: 'draft',
    });
  });

  it('no publica una entrada sin bloques', async () => {
    const created = await createPost(db, {
      authorId,
      metadata: {
        title: 'Borrador vacío',
        excerpt: 'Todavía no tiene contenido.',
        postType: 'article',
        slug: 'borrador-vacio',
        coverImage: '/images/covers/epsilon.webp',
      },
      now,
    });

    if (!created.ok) {
      throw new Error('No se pudo crear el borrador de prueba.');
    }

    const result = await changePostStatus(db, {
      postId: new ObjectId(created.id),
      action: 'publish',
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'empty_content' });
  });

  it('no publica una entrada sin portada WebP aunque tenga contenido', async () => {
    const created = await createPost(db, {
      authorId,
      metadata: {
        title: 'Entrada sin portada',
        excerpt: 'Tiene contenido, pero la portada no es válida.',
        postType: 'article',
        slug: 'entrada-sin-portada',
        coverImage: '/images/covers/epsilon.webp',
      },
      now,
    });

    if (!created.ok) {
      throw new Error('No se pudo crear el borrador de prueba.');
    }

    const postId = new ObjectId(created.id);
    const { posts } = getCollections(db);

    await updatePostContent(db, {
      postId,
      content: [{ type: 'paragraph', spans: [{ text: 'Contenido suficiente para publicar.' }] }],
      now,
    });

    await posts.updateOne({ _id: postId }, { $unset: { coverImage: '' } });

    expect(
      await changePostStatus(db, { postId, action: 'publish', now }),
    ).toEqual({ ok: false, reason: 'missing_cover' });
    expect(await posts.findOne({ _id: postId })).toMatchObject({ status: 'draft' });

    await posts.updateOne({ _id: postId }, { $set: { coverImage: '/images/covers/epsilon.png' } });

    expect(
      await changePostStatus(db, { postId, action: 'publish', now }),
    ).toEqual({ ok: false, reason: 'missing_cover' });
  });

  it('archiva, restaura y republica conservando la fecha original', async () => {
    const published = await postBySlug('bienvenida-a-epsilon');

    const archived = await changePostStatus(db, {
      postId: published._id,
      action: 'archive',
      now,
    });
    expect(archived).toMatchObject({ ok: true, status: 'archived' });
    expect(await findVisiblePostBySlug(db, 'bienvenida-a-epsilon', now)).toBeNull();

    const restored = await changePostStatus(db, {
      postId: published._id,
      action: 'restore',
      now,
    });
    expect(restored).toMatchObject({ ok: true, status: 'draft' });
    expect(await findVisiblePostBySlug(db, 'bienvenida-a-epsilon', now)).toBeNull();

    const republished = await changePostStatus(db, {
      postId: published._id,
      action: 'publish',
      now,
    });
    expect(republished).toMatchObject({
      ok: true,
      status: 'published',
      publishedAt: published.publishedAt,
    });
  });

  it('rechaza transiciones que no corresponden al estado actual', async () => {
    const draft = await postBySlug('borrador-de-ejemplo');

    const result = await changePostStatus(db, {
      postId: draft._id,
      action: 'restore',
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'invalid_transition' });
  });

  it('devuelve not_found para una entrada inexistente', async () => {
    const result = await changePostStatus(db, {
      postId: new ObjectId(),
      action: 'publish',
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'not_found' });
  });
});

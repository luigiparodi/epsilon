import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { getCollections } from '@/db/collections';
import { ensureIndexes } from '@/db/indexes';
import { seedDatabase } from '@/db/seed';
import {
  changePostStatus,
  createPost,
  deleteDraftPost,
  setFeaturedPost,
  updatePostContent,
  updatePostMetadata,
} from '@/modules/content/admin-write';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');

const metadata = {
  title: 'Entrada nueva',
  excerpt: 'Un resumen para la entrada nueva.',
  postType: 'article' as const,
  slug: 'entrada-nueva',
  coverImage: '/images/covers/epsilon.webp',
};

describeWithDatabase('escritura editorial', () => {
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

  it('crea un borrador y reserva su slug en la misma transacción', async () => {
    const result = await createPost(db, { authorId, metadata, now });

    expect(result.ok).toBe(true);
    expect(result.ok && result.slug).toBe('entrada-nueva');

    const { posts, slugs } = getCollections(db);
    const post = await posts.findOne({ currentSlug: 'entrada-nueva' });

    expect(post).not.toBeNull();
    expect(post?.status).toBe('draft');
    expect(post?.title).toBe('Entrada nueva');
    expect(post?.coverImage).toBe('/images/covers/epsilon.webp');
    expect(post?.content).toEqual([]);
    expect(post?.authorId?.toString()).toBe(authorId.toString());

    const slug = await slugs.findOne({ slug: 'entrada-nueva' });
    expect(slug?.kind).toBe('current');
    expect(slug?.postId?.toString()).toBe(post?._id.toString());
  });

  it('rechaza un slug ya usado sin crear una segunda entrada', async () => {
    const { posts } = getCollections(db);
    const before = await posts.countDocuments();

    const result = await createPost(db, {
      authorId,
      metadata: { ...metadata, slug: 'bienvenida-a-epsilon' },
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'slug_taken' });
    expect(await posts.countDocuments()).toBe(before);
    expect(await posts.findOne({ title: 'Entrada nueva' })).toBeNull();
  });

  it('actualiza los metadatos sin tocar el slug cuando no cambia', async () => {
    const stored = await getCollections(db).posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    const result = await updatePostMetadata(db, {
      postId: stored?._id ?? new ObjectId(),
      metadata: {
        title: 'Borrador actualizado',
        excerpt: 'Resumen actualizado.',
        postType: 'deep_dive',
        slug: 'borrador-de-ejemplo',
        coverImage: '/images/covers/borrador-de-ejemplo.webp',
      },
      now,
    });

    expect(result).toEqual({
      ok: true,
      slug: 'borrador-de-ejemplo',
      slugChanged: false,
    });

    const post = await getCollections(db).posts.findOne({ _id: stored?._id });
    expect(post?.title).toBe('Borrador actualizado');
    expect(post?.postType).toBe('deep_dive');
    expect(post?.coverImage).toBe('/images/covers/borrador-de-ejemplo.webp');
    expect(post?.updatedAt).toEqual(now);
  });

  it('conserva el slug anterior como histórico al renombrar', async () => {
    const { posts, slugs } = getCollections(db);
    const stored = await posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    const result = await updatePostMetadata(db, {
      postId: stored?._id ?? new ObjectId(),
      metadata: { ...metadata, title: 'Borrador renombrado', slug: 'borrador-renombrado' },
      now,
    });

    expect(result).toEqual({
      ok: true,
      slug: 'borrador-renombrado',
      slugChanged: true,
    });

    expect(await slugs.findOne({ slug: 'borrador-de-ejemplo' })).toMatchObject({
      kind: 'historical',
    });
    expect(await slugs.findOne({ slug: 'borrador-renombrado' })).toMatchObject({
      kind: 'current',
    });
    expect(await posts.findOne({ _id: stored?._id })).toMatchObject({
      currentSlug: 'borrador-renombrado',
      title: 'Borrador renombrado',
    });
  });

  it('no modifica nada cuando el slug nuevo pertenece a otra entrada', async () => {
    const { posts } = getCollections(db);
    const stored = await posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    const result = await updatePostMetadata(db, {
      postId: stored?._id ?? new ObjectId(),
      metadata: { ...metadata, title: 'No debería guardarse', slug: 'bienvenida-a-epsilon' },
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'slug_taken' });
    expect(await posts.findOne({ _id: stored?._id })).toMatchObject({
      currentSlug: 'borrador-de-ejemplo',
      title: 'Borrador de ejemplo',
    });
  });

  it('devuelve not_found para una entrada inexistente', async () => {
    const result = await updatePostMetadata(db, {
      postId: new ObjectId(),
      metadata,
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'not_found' });
  });

  it('guarda el contenido v2 validado y actualiza la fecha', async () => {
    const stored = await getCollections(db).posts.findOne({ currentSlug: 'borrador-de-ejemplo' });
    const content = [
      { type: 'paragraph', spans: [{ text: 'Hola ', }, { text: 'mundo', marks: ['bold'] }] },
      { type: 'heading', level: 2, spans: [{ text: 'Sección' }] },
    ];
    const savedAt = new Date('2026-12-01T09:00:00.000Z');

    const result = await updatePostContent(db, {
      postId: stored?._id ?? new ObjectId(),
      content,
      now: savedAt,
    });

    expect(result).toEqual({ ok: true, blockCount: 2 });
    expect(await getCollections(db).posts.findOne({ _id: stored?._id })).toMatchObject({
      content,
      contentSchemaVersion: 2,
      updatedAt: savedAt,
    });
  });

  it('permite guardar un borrador sin bloques', async () => {
    const stored = await getCollections(db).posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    const result = await updatePostContent(db, {
      postId: stored?._id ?? new ObjectId(),
      content: [],
      now,
    });

    expect(result).toEqual({ ok: true, blockCount: 0 });
    expect(await getCollections(db).posts.findOne({ _id: stored?._id })).toMatchObject({
      content: [],
    });
  });

  it('rechaza contenido inválido sin sobrescribir lo guardado', async () => {
    const { posts } = getCollections(db);
    const stored = await posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    const result = await updatePostContent(db, {
      postId: stored?._id ?? new ObjectId(),
      content: [{ type: 'code', language: 'ts', code: '' }],
      now,
    });

    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.reason).toBe('invalid');
    expect(await posts.findOne({ _id: stored?._id })).toMatchObject({
      content: stored?.content,
      contentSchemaVersion: stored?.contentSchemaVersion,
    });
  });

  it('devuelve not_found al guardar contenido de una entrada inexistente', async () => {
    const result = await updatePostContent(db, {
      postId: new ObjectId(),
      content: [{ type: 'paragraph', spans: [{ text: 'Hola.' }] }],
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'not_found' });
  });

  it('elimina un borrador y todos sus slugs en la misma transacción', async () => {
    const { posts, slugs } = getCollections(db);
    const stored = await posts.findOne({ currentSlug: 'borrador-de-ejemplo' });
    const postId = stored?._id ?? new ObjectId();

    const renamed = await updatePostMetadata(db, {
      postId,
      metadata: { ...metadata, title: 'Borrador por eliminar', slug: 'borrador-por-eliminar' },
      now,
    });

    expect(renamed.ok).toBe(true);
    expect(await slugs.countDocuments({ postId })).toBe(2);

    const result = await deleteDraftPost(db, { postId });

    expect(result).toEqual({ ok: true, slug: 'borrador-por-eliminar' });
    expect(await posts.findOne({ _id: postId })).toBeNull();
    expect(await slugs.countDocuments({ postId })).toBe(0);
    expect(await slugs.findOne({ slug: 'borrador-de-ejemplo' })).toBeNull();
    expect(await slugs.findOne({ slug: 'borrador-por-eliminar' })).toBeNull();
    expect(await slugs.countDocuments()).toBeGreaterThan(0);
  });

  it('libera el slug para que otra entrada pueda reutilizarlo', async () => {
    const stored = await getCollections(db).posts.findOne({ currentSlug: 'borrador-de-ejemplo' });
    const postId = stored?._id ?? new ObjectId();

    expect(await deleteDraftPost(db, { postId })).toEqual({
      ok: true,
      slug: 'borrador-de-ejemplo',
    });

    const created = await createPost(db, {
      authorId,
      metadata: { ...metadata, slug: 'borrador-de-ejemplo' },
      now,
    });

    expect(created).toEqual({
      ok: true,
      id: expect.any(String),
      slug: 'borrador-de-ejemplo',
    });
    expect(await getCollections(db).slugs.findOne({ slug: 'borrador-de-ejemplo' })).toMatchObject(
      { kind: 'current' },
    );
  });

  it('se niega a eliminar una entrada que no es borrador', async () => {
    const { posts, slugs } = getCollections(db);
    const published = await posts.findOne({ currentSlug: 'bienvenida-a-epsilon' });
    const postId = published?._id ?? new ObjectId();

    const result = await deleteDraftPost(db, { postId });

    expect(result).toEqual({ ok: false, reason: 'not_draft' });
    expect(await posts.findOne({ _id: postId })).not.toBeNull();
    expect(await slugs.findOne({ slug: 'bienvenida-a-epsilon' })).not.toBeNull();
  });

  it('devuelve not_found al eliminar un borrador inexistente', async () => {
    expect(await deleteDraftPost(db, { postId: new ObjectId() })).toEqual({
      ok: false,
      reason: 'not_found',
    });
  });

  it('destaca una sola entrada visible y limpia la marca al dejar de serlo', async () => {
    const { posts } = getCollections(db);
    const draft = await posts.findOne({ currentSlug: 'borrador-de-ejemplo' });

    if (!draft) {
      throw new Error('Falta el borrador de la semilla.');
    }

    expect(
      await setFeaturedPost(db, { postId: draft._id, featured: true, now }),
    ).toEqual({ ok: false, reason: 'not_visible' });

    await changePostStatus(db, { postId: draft._id, action: 'publish', now });

    expect(
      await setFeaturedPost(db, { postId: draft._id, featured: true, now }),
    ).toEqual({ ok: true, featured: true });

    const featured = await posts.find({ featured: true }).toArray();
    expect(featured.map((post) => post.currentSlug)).toEqual(['borrador-de-ejemplo']);

    const welcome = await posts.findOne({ currentSlug: 'bienvenida-a-epsilon' });
    expect(welcome?.featured).toBeUndefined();

    await changePostStatus(db, { postId: draft._id, action: 'unpublish', now });

    const unpublished = await posts.findOne({ _id: draft._id });
    expect(unpublished?.status).toBe('draft');
    expect(unpublished?.featured).toBeUndefined();
  });

  it('quita la marca de portada sin tocar el estado de la entrada', async () => {
    const { posts } = getCollections(db);
    const published = await posts.findOne({ currentSlug: 'bienvenida-a-epsilon' });

    if (!published) {
      throw new Error('Falta la entrada publicada de la semilla.');
    }

    expect(
      await setFeaturedPost(db, { postId: published._id, featured: false, now }),
    ).toEqual({ ok: true, featured: false });

    const stored = await posts.findOne({ _id: published._id });
    expect(stored?.status).toBe('published');
    expect(stored?.featured).toBeUndefined();
  });

  it('devuelve not_found al destacar una entrada inexistente', async () => {
    expect(
      await setFeaturedPost(db, { postId: new ObjectId(), featured: true, now }),
    ).toEqual({ ok: false, reason: 'not_found' });
  });
});

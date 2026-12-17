import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { getCollections } from '@/db/collections';
import { ensureIndexes } from '@/db/indexes';
import { seedDatabase } from '@/db/seed';
import {
  createPost,
  updatePostContent,
  updatePostMetadata,
} from '@/modules/content/admin-write';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-17T12:00:00.000Z');

const metadata = {
  title: 'Entrada con descubrimiento',
  excerpt: 'Un resumen breve.',
  postType: 'article' as const,
  slug: 'entrada-con-descubrimiento',
  coverImage: '/images/covers/epsilon.webp',
};

describeWithDatabase('escritura de taxonomía y búsqueda', () => {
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

  it('reutiliza la etiqueta canónica cuando dos entradas comparten slug', async () => {
    const first = await createPost(db, {
      authorId,
      metadata: { ...metadata, tags: [{ slug: 'diseno', label: 'Diseño' }] },
      now,
    });
    const second = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        slug: 'segunda-entrada',
        tags: [{ slug: 'diseno', label: 'diseno' }],
      },
      now,
    });

    expect(first.ok && second.ok).toBe(true);

    const stored = await getCollections(db).posts.findOne({ currentSlug: 'segunda-entrada' });
    expect(stored?.tags).toEqual([{ slug: 'diseno', label: 'Diseño' }]);
  });

  it('conserva el título de la serie existente y rechaza un orden repetido', async () => {
    await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 1 },
      },
      now,
    });

    const second = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        slug: 'segunda-parte',
        series: { slug: 'serie-de-prueba', title: 'serie de prueba', order: 2 },
      },
      now,
    });

    expect(second.ok).toBe(true);

    const stored = await getCollections(db).posts.findOne({ currentSlug: 'segunda-parte' });
    expect(stored?.series).toEqual({
      slug: 'serie-de-prueba',
      title: 'Serie de Prueba',
      order: 2,
    });

    const repeated = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        slug: 'tercera-parte',
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 1 },
      },
      now,
    });

    expect(repeated).toEqual({ ok: false, reason: 'series_order_taken' });
    expect(await getCollections(db).posts.findOne({ currentSlug: 'tercera-parte' })).toBeNull();
  });

  it('reconstruye searchText al guardar el contenido y lo limpia al quitarlo', async () => {
    const created = await createPost(db, { authorId, metadata, now });
    const postId = new ObjectId(created.ok ? created.id : undefined);
    const { posts } = getCollections(db);

    await updatePostContent(db, {
      postId,
      content: [
        { type: 'paragraph', spans: [{ text: 'Texto visible sobre MongoDB Atlas.' }] },
        { type: 'code', language: 'ts', code: 'const oculto = 1;' },
      ],
      now,
    });

    const withContent = await posts.findOne({ _id: postId });
    expect(withContent?.searchText).toBe('Texto visible sobre MongoDB Atlas.');

    await updatePostContent(db, { postId, content: [], now });
    const cleared = await posts.findOne({ _id: postId });
    expect(cleared?.searchText).toBe('');
  });

  it('elimina etiquetas y serie cuando se quitan de los metadatos', async () => {
    const created = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        tags: [{ slug: 'diseno', label: 'Diseño' }],
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 1 },
      },
      now,
    });
    const postId = new ObjectId(created.ok ? created.id : undefined);
    const { posts } = getCollections(db);

    const result = await updatePostMetadata(db, {
      postId,
      metadata: {
        title: metadata.title,
        excerpt: metadata.excerpt,
        postType: metadata.postType,
        slug: metadata.slug,
        coverImage: metadata.coverImage,
        tags: [],
      },
      now,
    });

    expect(result.ok).toBe(true);

    const stored = await posts.findOne({ _id: postId });
    expect(stored?.tags).toBeUndefined();
    expect(stored?.series).toBeUndefined();
  });

  it('rechaza un orden repetido también al actualizar metadatos', async () => {
    const first = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 1 },
      },
      now,
    });
    const second = await createPost(db, {
      authorId,
      metadata: {
        ...metadata,
        slug: 'segunda-parte',
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 2 },
      },
      now,
    });

    expect(first.ok && second.ok).toBe(true);

    const result = await updatePostMetadata(db, {
      postId: new ObjectId(second.ok ? second.id : undefined),
      metadata: {
        ...metadata,
        slug: 'segunda-parte',
        series: { slug: 'serie-de-prueba', title: 'Serie de Prueba', order: 1 },
      },
      now,
    });

    expect(result).toEqual({ ok: false, reason: 'series_order_taken' });
  });
});

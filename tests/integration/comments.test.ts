import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import {
  createComment,
  deleteOwnComment,
  editOwnComment,
  listAdminComments,
  listCommentThreads,
  moderateComment,
} from '@/modules/comments/repository';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-06T12:00:00.000Z');

async function createAccount(db: Db, name: string) {
  const _id = new ObjectId();
  await db.collection('accounts').insertOne({
    _id,
    email: `${name.toLowerCase()}@epsilon.test`,
    emailKey: `${name.toLowerCase()}@epsilon.test`,
    passwordHash: 'hash',
    role: 'member',
    status: 'active',
    displayName: name,
    mustChangePassword: false,
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return _id;
}

async function createPost(db: Db, slug = 'entrada') {
  const _id = new ObjectId();
  await db.collection('posts').insertOne({
    _id,
    authorId: new ObjectId(),
    currentSlug: slug,
    title: slug,
    excerpt: 'resumen',
    postType: 'article',
    status: 'published',
    content: [],
    contentSchemaVersion: 1,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return _id;
}

describeWithDatabase('comentarios', () => {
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
  });

  it('crea una raíz y una respuesta de un solo nivel', async () => {
    const postId = await createPost(db);
    const authorId = await createAccount(db, 'Ana');
    const root = await createComment(db, { postId, authorId, body: 'Primer comentario', now });

    expect(root.ok).toBe(true);

    if (!root.ok) {
      return;
    }

    const reply = await createComment(db, {
      postId,
      authorId,
      parentId: root.comment._id,
      body: 'Una respuesta',
      now: new Date(now.getTime() + 1_000),
    });

    expect(reply.ok).toBe(true);

    const list = await listCommentThreads(db, postId);
    expect(list.total).toBe(2);
    expect(list.threads).toHaveLength(1);
    expect(list.threads[0]?.root.body).toBe('Primer comentario');
    expect(list.threads[0]?.replies.map((item) => item.body)).toEqual(['Una respuesta']);
  });

  it('rechaza respuestas anidadas y padres de otra entrada', async () => {
    const postId = await createPost(db);
    const otherPostId = await createPost(db, 'otra');
    const authorId = await createAccount(db, 'Ana');
    const root = await createComment(db, { postId, authorId, body: 'Raíz', now });

    if (!root.ok) {
      throw new Error('No se creó la raíz');
    }

    const reply = await createComment(db, {
      postId,
      authorId,
      parentId: root.comment._id,
      body: 'Respuesta',
      now,
    });

    if (!reply.ok) {
      throw new Error('No se creó la respuesta');
    }

    await expect(
      createComment(db, {
        postId,
        authorId,
        parentId: reply.comment._id,
        body: 'Respuesta de respuesta',
        now,
      }),
    ).resolves.toEqual({ ok: false, reason: 'depth_exceeded' });

    await expect(
      createComment(db, {
        postId: otherPostId,
        authorId,
        parentId: root.comment._id,
        body: 'Cruzada',
        now,
      }),
    ).resolves.toEqual({ ok: false, reason: 'parent_not_found' });
  });

  it('solo el autor edita o elimina, y la eliminación conserva el hilo', async () => {
    const postId = await createPost(db);
    const authorId = await createAccount(db, 'Ana');
    const otherId = await createAccount(db, 'Beto');
    const root = await createComment(db, { postId, authorId, body: 'Original', now });

    if (!root.ok) {
      throw new Error('No se creó la raíz');
    }

    await createComment(db, {
      postId,
      authorId: otherId,
      parentId: root.comment._id,
      body: 'Respuesta de Beto',
      now,
    });

    expect(await editOwnComment(db, root.comment._id, otherId, 'Intento ajeno')).toBeNull();

    const edited = await editOwnComment(db, root.comment._id, authorId, 'Editado', new Date(now.getTime() + 1_000));
    expect(edited?.body).toBe('Editado');
    expect(edited?.editedAt).toEqual(new Date(now.getTime() + 1_000));

    const deleted = await deleteOwnComment(db, root.comment._id, authorId);
    expect(deleted?.status).toBe('deleted');
    expect(deleted?.body).toBe('');

    const list = await listCommentThreads(db, postId);
    expect(list.threads[0]?.root.status).toBe('deleted');
    expect(list.threads[0]?.root.body).toBe('');
    expect(list.threads[0]?.replies.map((item) => item.body)).toEqual(['Respuesta de Beto']);
  });

  it('oculta una raíz con sus respuestas y permite restaurarla', async () => {
    const postId = await createPost(db);
    const authorId = await createAccount(db, 'Ana');
    const adminId = await createAccount(db, 'Admin');
    const root = await createComment(db, { postId, authorId, body: 'Visible', now });

    if (!root.ok) {
      throw new Error('No se creó la raíz');
    }

    await createComment(db, {
      postId,
      authorId,
      parentId: root.comment._id,
      body: 'Respuesta',
      now,
    });

    expect((await listCommentThreads(db, postId)).threads).toHaveLength(1);

    const hidden = await moderateComment(db, root.comment._id, adminId, 'hide');
    expect(hidden?.status).toBe('hidden');
    expect((await listCommentThreads(db, postId)).threads).toHaveLength(0);

    await moderateComment(db, root.comment._id, adminId, 'unhide');
    expect((await listCommentThreads(db, postId)).threads).toHaveLength(1);
  });

  it('lista comentarios para moderación con autor y entrada', async () => {
    const postId = await createPost(db, 'entrada-moderada');
    const authorId = await createAccount(db, 'Ana');
    await createComment(db, { postId, authorId, body: 'Para moderar', now });
    await createAccount(db, 'Admin');

    const items = await listAdminComments(db, { status: 'visible' });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      body: 'Para moderar',
      authorName: 'Ana',
      postTitle: 'entrada-moderada',
      postSlug: 'entrada-moderada',
    });
  });
});

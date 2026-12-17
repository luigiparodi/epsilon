import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes, INDEX_SPECS } from '@/db/indexes';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-26T12:00:00.000Z');

function account(overrides: Record<string, unknown> = {}) {
  return {
    email: 'admin@epsilon.test',
    emailKey: 'admin@epsilon.test',
    passwordHash: 'argon2-hash',
    role: 'admin',
    status: 'active',
    displayName: 'Admin',
    mustChangePassword: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function post(slug: string) {
  return {
    authorId: new ObjectId(),
    currentSlug: slug,
    title: slug,
    excerpt: 'resumen',
    postType: 'article',
    status: 'draft',
    content: [],
    contentSchemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  };
}

describeWithDatabase('índices', () => {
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

  it('crea todos los índices declarados con sus opciones', async () => {
    for (const spec of INDEX_SPECS) {
      const indexes = await db.collection(spec.collection).indexes();
      const index = indexes.find((candidate) => candidate.name === spec.options.name);

      expect(index, `${spec.collection}.${spec.options.name}`).toBeDefined();
      expect(index?.unique ?? false).toBe(spec.options.unique ?? false);
      expect(index?.expireAfterSeconds).toBe(spec.options.expireAfterSeconds);
    }
  });

  it('es idempotente al ejecutarse dos veces', async () => {
    const before = await db.collection('accounts').indexes();
    await ensureIndexes(db);
    const after = await db.collection('accounts').indexes();

    expect(after.map((index) => index.name)).toEqual(before.map((index) => index.name));
  });

  it('permite un solo administrador', async () => {
    const accounts = db.collection('accounts');

    await accounts.insertOne(account());

    await expect(
      accounts.insertOne(
        account({ email: 'otro@epsilon.test', emailKey: 'otro@epsilon.test', role: 'admin' }),
      ),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('exige correo único solo mientras la cuenta no esté eliminada', async () => {
    const accounts = db.collection('accounts');

    await accounts.insertOne(account({ role: 'member' }));

    await expect(
      accounts.insertOne(
        account({
          email: 'duplicado@epsilon.test',
          emailKey: 'admin@epsilon.test',
          role: 'member',
        }),
      ),
    ).rejects.toMatchObject({ code: 11000 });

    await accounts.insertOne(
      account({ email: 'uno@epsilon.test', emailKey: 'uno@epsilon.test', role: 'member' }),
    );
    await accounts.updateOne({ email: 'uno@epsilon.test' }, { $unset: { emailKey: '' } });
    await accounts.insertOne(
      account({ email: 'dos@epsilon.test', emailKey: 'dos@epsilon.test', role: 'member' }),
    );
    await accounts.updateOne({ email: 'dos@epsilon.test' }, { $unset: { emailKey: '' } });

    expect(await accounts.countDocuments({ emailKey: { $exists: false } })).toBe(2);
  });

  it('rechaza slugs duplicados en posts y en slugs', async () => {
    await db.collection('posts').insertOne(post('mismo-slug'));

    await expect(db.collection('posts').insertOne(post('mismo-slug'))).rejects.toMatchObject({
      code: 11000,
    });

    const postId = new ObjectId();
    const slug = { slug: 'unico', postId, kind: 'current', createdAt: now };
    await db.collection('slugs').insertOne(slug);
    await expect(db.collection('slugs').insertOne(slug)).rejects.toMatchObject({ code: 11000 });
  });

  it('impide repetir el número de parte dentro de una serie', async () => {
    const posts = db.collection('posts');
    const series = { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 1 };

    await posts.insertOne({ ...post('parte-1'), series });
    await posts.insertOne({ ...post('parte-2'), series: { ...series, order: 2 } });

    await expect(
      posts.insertOne({ ...post('parte-1-bis'), series }),
    ).rejects.toMatchObject({ code: 11000 });

    // El mismo número en otra serie sí es válido.
    await posts.insertOne({
      ...post('otra-parte-1'),
      series: { slug: 'otra-serie', title: 'Otra serie', order: 1 },
    });
  });

  it('declara TTL sobre sesiones, intentos, límites y previews', async () => {
    const sessions = await db.collection('sessions').indexes();
    const attempts = await db.collection('loginAttempts').indexes();
    const limits = await db.collection('rateLimits').indexes();
    const previews = await db.collection('previewTokens').indexes();

    expect(sessions.find((index) => index.name === 'sessions_expiresAt_ttl')?.expireAfterSeconds).toBe(0);
    expect(
      attempts.find((index) => index.name === 'loginAttempts_expiresAt_ttl')?.expireAfterSeconds,
    ).toBe(0);
    expect(
      limits.find((index) => index.name === 'rateLimits_expiresAt_ttl')?.expireAfterSeconds,
    ).toBe(0);
    expect(
      previews.find((index) => index.name === 'previewTokens_expiresAt_ttl')?.expireAfterSeconds,
    ).toBe(0);
  });
});

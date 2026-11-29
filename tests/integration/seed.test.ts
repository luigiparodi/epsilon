import { verify } from '@node-rs/argon2';
import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-26T12:00:00.000Z');
const options = { adminEmail: 'Admin@Epsilon.test', adminPassword: 'dev-pass', now };

describeWithDatabase('seedDatabase', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
  });

  it('crea el administrador con hash Argon2id y sin guardar la contraseña', async () => {
    const result = await seedDatabase(db, options);
    expect(result.adminCreated).toBe(true);

    const admin = await db.collection('accounts').findOne({ role: 'admin' });

    expect(admin?.email).toBe('admin@epsilon.test');
    expect(admin?.emailKey).toBe('admin@epsilon.test');
    expect(admin?.passwordHash).not.toBe(options.adminPassword);
    expect(admin?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await verify(admin?.passwordHash as string, options.adminPassword)).toBe(true);
    expect(admin?.mustChangePassword).toBe(true);
  });

  it('marca mustChangePassword en falso cuando la contraseña es lo bastante larga', async () => {
    await seedDatabase(db, { ...options, adminPassword: 'una-clave-larga-y-propia' });

    const admin = await db.collection('accounts').findOne({ role: 'admin' });
    expect(admin?.mustChangePassword).toBe(false);
  });

  it('crea cuatro entradas con sus estados y slugs actuales', async () => {
    await seedDatabase(db, options);

    const posts = await db.collection('posts').find({}).sort({ currentSlug: 1 }).toArray();
    const statuses = Object.fromEntries(posts.map((post) => [post.currentSlug, post.status]));

    expect(posts).toHaveLength(4);
    expect(statuses).toEqual({
      'arquitectura-de-la-plataforma': 'scheduled',
      'bienvenida-a-epsilon': 'published',
      'borrador-de-ejemplo': 'draft',
      'entrada-archivada': 'archived',
    });

    const published = posts.find((post) => post.currentSlug === 'bienvenida-a-epsilon');
    const scheduled = posts.find((post) => post.currentSlug === 'arquitectura-de-la-plataforma');
    const draft = posts.find((post) => post.currentSlug === 'borrador-de-ejemplo');

    expect(published?.publishedAt).toBeInstanceOf(Date);
    expect(published?.publishedAt?.getTime()).toBeLessThan(now.getTime());
    expect(scheduled?.publishedAt?.getTime()).toBeGreaterThan(now.getTime());
    expect(draft?.publishedAt).toBeUndefined();

    const slugs = await db.collection('slugs').find({ kind: 'current' }).toArray();
    expect(slugs).toHaveLength(4);
  });

  it('es idempotente y no duplica documentos', async () => {
    const first = await seedDatabase(db, options);
    expect(first.postsCreated).toHaveLength(4);

    const second = await seedDatabase(db, options);
    expect(second.adminCreated).toBe(false);
    expect(second.postsCreated).toEqual([]);

    expect(await db.collection('accounts').countDocuments()).toBe(1);
    expect(await db.collection('posts').countDocuments()).toBe(4);
    expect(await db.collection('slugs').countDocuments()).toBe(4);
  });

  it('no sobrescribe contenido editado', async () => {
    await seedDatabase(db, options);
    await db
      .collection('posts')
      .updateOne({ currentSlug: 'bienvenida-a-epsilon' }, { $set: { title: 'Título editado' } });

    await seedDatabase(db, options);

    const post = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });
    expect(post?.title).toBe('Título editado');
  });
});

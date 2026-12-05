import { ObjectId } from 'mongodb';
import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import { findAdminPostById, listAdminPosts } from '@/modules/content/admin';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');

describeWithDatabase('repositorio editorial', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await seedDatabase(db, { adminEmail: 'admin@epsilon.test', adminPassword: 'dev-pass', now });
  });

  it('lista todas las entradas con sus conteos por estado', async () => {
    const result = await listAdminPosts(db);

    expect(result.total).toBe(4);
    expect(result.items).toHaveLength(4);
    expect(result.counts).toEqual({
      all: 4,
      draft: 1,
      scheduled: 1,
      published: 1,
      archived: 1,
    });
    expect(result.filters).toEqual({ status: 'all', postType: 'all' });
    expect(
      result.items.find((item) => item.slug === 'bienvenida-a-epsilon')?.featured,
    ).toBe(true);
  });

  it('filtra por estado sin perder los conteos globales', async () => {
    const result = await listAdminPosts(db, { status: 'draft' });

    expect(result.total).toBe(1);
    expect(result.items.map((item) => item.slug)).toEqual(['borrador-de-ejemplo']);
    expect(result.counts.all).toBe(4);
  });

  it('filtra por tipo de entrada', async () => {
    const result = await listAdminPosts(db, { postType: 'deep_dive' });

    expect(result.total).toBe(1);
    expect(result.items[0]?.slug).toBe('arquitectura-de-la-plataforma');
    expect(result.items[0]?.postType).toBe('deep_dive');
  });

  it('devuelve un listado vacío cuando la combinación no existe', async () => {
    const result = await listAdminPosts(db, { status: 'draft', postType: 'case_study' });

    expect(result.total).toBe(0);
    expect(result.items).toEqual([]);
    expect(result.totalPages).toBe(0);
  });

  it('pagina y ordena por la última actualización', async () => {
    await db
      .collection('posts')
      .updateOne({ currentSlug: 'entrada-archivada' }, { $set: { updatedAt: new Date(now.getTime() + 1_000) } });

    const first = await listAdminPosts(db, { page: 1, pageSize: 2 });
    const second = await listAdminPosts(db, { page: 2, pageSize: 2 });

    expect(first.totalPages).toBe(2);
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(2);
    expect(first.items[0]?.slug).toBe('entrada-archivada');
    expect(first.items.map((item) => item.id)).not.toContain(second.items[0]?.id);
  });

  it('encuentra una entrada por id y rechaza ids inválidos o inexistentes', async () => {
    const stored = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });
    const found = await findAdminPostById(db, stored?._id.toString() ?? '');

    expect(found?.title).toBe('Bienvenida a Epsilon');
    expect(found?.featured).toBe(true);
    expect(found?.content.length).toBeGreaterThan(0);
    expect(await findAdminPostById(db, 'no-es-un-id')).toBeNull();
    expect(await findAdminPostById(db, new ObjectId().toString())).toBeNull();
  });
});

import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { backfillDiscovery } from '@/db/backfill';
import { getCollections, type PostDoc } from '@/db/collections';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-17T12:00:00.000Z');

function post(slug: string, content: unknown[], contentSchemaVersion: number): PostDoc {
  return {
    _id: new ObjectId(),
    authorId: new ObjectId(),
    currentSlug: slug,
    title: slug,
    excerpt: 'resumen',
    postType: 'article',
    status: 'draft',
    content,
    contentSchemaVersion,
    createdAt: now,
    updatedAt: now,
  };
}

describeWithDatabase('backfill de descubrimiento', () => {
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

  it('reconstruye searchText en entradas con y sin el campo', async () => {
    const { posts } = getCollections(db);
    const legacy = post(
      'antigua',
      [{ type: 'paragraph', text: 'Contenido heredado sobre índices.' }],
      1,
    );
    const current = post(
      'actual',
      [{ type: 'paragraph', spans: [{ text: 'Contenido enriquecido.' }] }],
      2,
    );

    await posts.insertMany([legacy, current]);
    const result = await backfillDiscovery(db);

    expect(result).toEqual({ scanned: 2, updated: 2 });
    expect((await posts.findOne({ _id: legacy._id }))?.searchText).toBe(
      'Contenido heredado sobre índices.',
    );
    expect((await posts.findOne({ _id: current._id }))?.searchText).toBe('Contenido enriquecido.');
  });

  it('es idempotente y no modifica el contenido', async () => {
    const { posts } = getCollections(db);
    const entry = post('actual', [{ type: 'paragraph', spans: [{ text: 'Texto.' }] }], 2);

    await posts.insertOne(entry);
    await backfillDiscovery(db);

    const again = await backfillDiscovery(db);

    expect(again).toEqual({ scanned: 1, updated: 0 });

    const stored = await posts.findOne({ _id: entry._id });
    expect(stored?.content).toEqual(entry.content);
    expect(stored?.searchText).toBe('Texto.');
  });

  it('deja searchText vacío cuando el contenido no es válido', async () => {
    const { posts } = getCollections(db);
    const broken = post('rota', [{ type: 'paragraph' }], 2);

    await posts.insertOne(broken);
    await backfillDiscovery(db);

    expect((await posts.findOne({ _id: broken._id }))?.searchText).toBe('');
  });
});

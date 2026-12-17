import { ObjectId } from 'mongodb';
import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import { getDashboardMetrics } from '@/modules/metrics/dashboard-metrics';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');

describeWithDatabase('métricas del panel', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await seedDatabase(db, {
      adminEmail: 'admin@epsilon.test',
      adminPassword: 'dev-pass',
      now,
    });
  });

  it('resume el contenido sembrado dentro de la ventana de doce meses', async () => {
    const metrics = await getDashboardMetrics(db, { now, timeZone: 'UTC' });

    expect(metrics.totals).toMatchObject({
      published: 5,
      scheduled: 1,
      drafts: 1,
      archived: 1,
      members: 0,
      activeSessions: 0,
      visibleComments: 0,
      hiddenComments: 0,
    });
    expect(metrics.publications).toHaveLength(12);
    expect(metrics.publications.find((point) => point.month === '2026-10')?.value).toBe(4);
    expect(metrics.current.publications).toBe(0);
    expect(metrics.byStatus.map((item) => item.key)).toEqual([
      'published',
      'scheduled',
      'draft',
      'archived',
    ]);
    expect(metrics.byType.find((item) => item.key === 'article')?.value).toBe(5);
    expect(metrics.byType.find((item) => item.key === 'deep_dive')?.value).toBe(1);
    expect(metrics.byType.find((item) => item.key === 'case_study')?.value).toBe(2);
    expect(metrics.topPosts).toEqual([]);
  });

  it('cuenta comentarios, miembros y sesiones sin incluir los eliminados', async () => {
    const accountId = new ObjectId();

    await db.collection('accounts').insertOne({
      _id: accountId,
      email: 'ana@epsilon.test',
      emailKey: 'ana@epsilon.test',
      passwordHash: 'hash',
      role: 'member',
      status: 'active',
      displayName: 'Ana',
      mustChangePassword: false,
      createdAt: new Date('2026-11-20T12:00:00.000Z'),
      updatedAt: now,
    });
    await db.collection('sessions').insertOne({
      _id: new ObjectId(),
      accountId,
      tokenHash: 'token-hash',
      expiresAt: new Date(now.getTime() + 86_400_000),
      createdAt: now,
      lastUsedAt: now,
    });

    const post = await db
      .collection('posts')
      .findOne({ currentSlug: 'bienvenida-a-epsilon' });

    expect(post).not.toBeNull();

    await db.collection('comments').insertMany([
      {
        _id: new ObjectId(),
        postId: post!._id,
        authorId: accountId,
        depth: 0,
        body: 'Un comentario visible.',
        status: 'visible',
        createdAt: new Date('2026-11-25T12:00:00.000Z'),
        updatedAt: now,
      },
      {
        _id: new ObjectId(),
        postId: post!._id,
        authorId: accountId,
        depth: 0,
        body: 'Un comentario oculto.',
        status: 'hidden',
        createdAt: new Date('2026-11-26T12:00:00.000Z'),
        updatedAt: now,
      },
      {
        _id: new ObjectId(),
        postId: post!._id,
        authorId: accountId,
        depth: 0,
        body: '',
        status: 'deleted',
        createdAt: new Date('2026-11-27T12:00:00.000Z'),
        updatedAt: now,
      },
    ]);

    const metrics = await getDashboardMetrics(db, { now, timeZone: 'UTC' });

    expect(metrics.totals.members).toBe(1);
    expect(metrics.totals.activeSessions).toBe(1);
    expect(metrics.totals.visibleComments).toBe(1);
    expect(metrics.totals.hiddenComments).toBe(1);
    expect(metrics.current.comments).toBe(2);
    expect(metrics.current.members).toBe(1);
    expect(metrics.comments.at(-1)?.value).toBe(2);
    expect(metrics.topPosts).toEqual([
      {
        id: post!._id.toString(),
        title: 'Bienvenida a Epsilon',
        slug: 'bienvenida-a-epsilon',
        comments: 1,
      },
    ]);
  });
});

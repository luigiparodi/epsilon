import { ObjectId, type Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { seedDatabase } from '@/db/seed';
import {
  createPreviewLink,
  listActivePreviewTokens,
  resolvePreviewToken,
  revokePreviewToken,
} from '@/modules/content/preview';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-12-15T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1_000;

describeWithDatabase('vistas previas privadas', () => {
  let db: Db;
  let draftId: ObjectId;
  let adminId: ObjectId;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await seedDatabase(db, { adminEmail: 'admin@epsilon.test', adminPassword: 'dev-pass', now });

    const draft = await db.collection('posts').findOne({ currentSlug: 'borrador-de-ejemplo' });
    const admin = await db.collection('accounts').findOne({ emailKey: 'admin@epsilon.test' });

    draftId = draft?._id ?? new ObjectId();
    adminId = admin?._id ?? new ObjectId();
  });

  it('guarda solo el hash y resuelve un borrador con el token en claro', async () => {
    const link = await createPreviewLink(db, {
      postId: draftId,
      createdBy: adminId,
      now,
    });

    expect(link).not.toBeNull();

    const stored = await db
      .collection('previewTokens')
      .findOne({ _id: new ObjectId(link?.id) });

    expect(stored?.tokenHash).not.toBe(link?.token);
    expect(stored?.tokenHash).toHaveLength(64);
    expect(stored?.expiresAt).toEqual(new Date(now.getTime() + 7 * DAY_MS));

    const post = await resolvePreviewToken(db, link?.token ?? '', now);
    expect(post?.slug).toBe('borrador-de-ejemplo');
  });

  it('no resuelve tokens vencidos, revocados o desconocidos', async () => {
    const expired = await createPreviewLink(db, {
      postId: draftId,
      createdBy: adminId,
      now: new Date(now.getTime() - 8 * DAY_MS),
    });

    expect(await resolvePreviewToken(db, expired?.token ?? '', now)).toBeNull();

    const link = await createPreviewLink(db, { postId: draftId, createdBy: adminId, now });
    const tokenId = new ObjectId(link?.id);

    expect(await revokePreviewToken(db, { postId: draftId, tokenId, now })).toBe(true);
    expect(await resolvePreviewToken(db, link?.token ?? '', now)).toBeNull();
    expect(await resolvePreviewToken(db, 'x'.repeat(40), now)).toBeNull();
  });

  it('solo revoca enlaces de la misma entrada y lista los vigentes', async () => {
    const link = await createPreviewLink(db, { postId: draftId, createdBy: adminId, now });
    const tokenId = new ObjectId(link?.id);

    expect(
      await revokePreviewToken(db, { postId: new ObjectId(), tokenId, now }),
    ).toBe(false);

    const active = await listActivePreviewTokens(db, draftId, now);
    expect(active.map((token) => token.id)).toEqual([tokenId.toString()]);

    await revokePreviewToken(db, { postId: draftId, tokenId, now });
    expect(await listActivePreviewTokens(db, draftId, now)).toEqual([]);
  });

  it('no crea enlaces para una entrada inexistente', async () => {
    expect(
      await createPreviewLink(db, { postId: new ObjectId(), createdBy: adminId, now }),
    ).toBeNull();
  });
});

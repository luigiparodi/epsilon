import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import { consumeRateLimit } from '@/lib/rate-limit';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const windowMs = 10 * 60 * 1_000;
const now = new Date('2026-12-06T12:00:00.000Z');

describeWithDatabase('límite de frecuencia', () => {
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

  it('permite hasta el máximo y bloquea el siguiente intento', async () => {
    const options = { key: 'comment:account:abc', windowMs, max: 3, now };

    expect((await consumeRateLimit(db, options)).allowed).toBe(true);
    expect((await consumeRateLimit(db, options)).allowed).toBe(true);
    expect((await consumeRateLimit(db, options)).allowed).toBe(true);

    const blocked = await consumeRateLimit(db, options);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBe(windowMs);
  });

  it('reinicia el contador en la ventana siguiente', async () => {
    const options = { key: 'comment:account:abc', windowMs, max: 1, now };
    await consumeRateLimit(db, options);
    expect((await consumeRateLimit(db, options)).allowed).toBe(false);

    const nextWindow = new Date(now.getTime() + windowMs);
    expect(
      (await consumeRateLimit(db, { ...options, now: nextWindow })).allowed,
    ).toBe(true);
  });

  it('separa claves distintas', async () => {
    const base = { windowMs, max: 1, now };
    await consumeRateLimit(db, { ...base, key: 'uno' });

    expect((await consumeRateLimit(db, { ...base, key: 'dos' })).allowed).toBe(true);
  });
});

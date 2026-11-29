import type { MongoClient } from 'mongodb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MongoGlobal = typeof globalThis & { __epsilonMongoClient?: Promise<MongoClient> };

beforeEach(() => {
  vi.resetModules();
  delete (globalThis as MongoGlobal).__epsilonMongoClient;
});

afterEach(() => {
  vi.unstubAllEnvs();
  delete (globalThis as MongoGlobal).__epsilonMongoClient;
});

describe('getMongoClient', () => {
  it('reutiliza el cliente cacheado en globalThis', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017');
    const fake = { db: () => ({}) } as unknown as MongoClient;
    (globalThis as MongoGlobal).__epsilonMongoClient = Promise.resolve(fake);

    const { getMongoClient } = await import('@/db/client');

    await expect(getMongoClient()).resolves.toBe(fake);
    await expect(getMongoClient()).resolves.toBe(fake);
  });

  it('falla con un mensaje explícito cuando falta la cadena de conexión', async () => {
    vi.stubEnv('MONGODB_URI', '');

    const { getMongoClient } = await import('@/db/client');

    expect(() => getMongoClient()).toThrow(/MONGODB_URI no está configurada/);
  });
});

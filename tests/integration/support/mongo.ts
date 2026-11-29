import { MongoClient, type Db } from 'mongodb';
import { describe } from 'vitest';

const uri = process.env.MONGODB_TEST_URI;

type Suite = (name: string, fn: () => void) => void;

/** Las pruebas de integración se omiten si no hay una base de pruebas configurada. */
export const describeWithDatabase: Suite = uri ? describe : describe.skip;

/**
 * Cada archivo de prueba corre en su propio proceso, así que usa una base
 * distinta para no pisarse cuando los archivos se ejecutan en paralelo.
 */
const databaseName = `epsilon_test_${process.env.VITEST_POOL_ID ?? '0'}_${
  process.env.VITEST_WORKER_ID ?? '0'
}`;

let client: MongoClient | undefined;
let database: Db | undefined;

export async function startTestDatabase(): Promise<Db> {
  if (!uri) {
    throw new Error('MONGODB_TEST_URI no está definida.');
  }

  client = await new MongoClient(uri, { serverSelectionTimeoutMS: 8_000 }).connect();
  database = client.db(databaseName);
  return database;
}

export async function stopTestDatabase(): Promise<void> {
  await database?.dropDatabase();
  await client?.close();
  client = undefined;
  database = undefined;
}

export async function resetTestDatabase(db: Db): Promise<void> {
  const collections = await db.listCollections().toArray();
  await Promise.all(collections.map((collection) => db.collection(collection.name).drop()));
}

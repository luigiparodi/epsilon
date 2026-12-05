import { MongoClient, type Db } from 'mongodb';
import { getEnv } from '../lib/env.ts';
import { ensureIndexes } from './indexes.ts';

type MongoGlobal = typeof globalThis & {
  __epsilonMongoClient?: Promise<MongoClient>;
};

const globalForMongo = globalThis as MongoGlobal;

let indexesReady: Promise<void> | undefined;

function connect(uri: string): Promise<MongoClient> {
  return new MongoClient(uri, {
    appName: 'epsilon',
    maxPoolSize: 10,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 8_000,
  }).connect();
}

/**
 * Cliente cacheado en `globalThis`: en serverless cada invocación reutiliza la
 * conexión en caliente y nunca se abre un cliente por petición.
 */
export function getMongoClient(): Promise<MongoClient> {
  const { MONGODB_URI } = getEnv();

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI no está configurada: no se puede abrir la conexión.');
  }

  globalForMongo.__epsilonMongoClient ??= connect(MONGODB_URI).catch((error: unknown) => {
    // No dejar cacheado un fallo de conexión: la siguiente petición reintenta.
    globalForMongo.__epsilonMongoClient = undefined;
    throw error;
  });

  return globalForMongo.__epsilonMongoClient;
}

/**
 * Devuelve la base sin garantizar índices. Se usa en comprobaciones ligeras,
 * como el `ping` de `/api/health`, donde no conviene pagar la inicialización.
 */
export async function getClientDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(getEnv().MONGODB_DB);
}

/**
 * Devuelve la base y garantiza los índices una vez por proceso. `createIndex`
 * es idempotente, así que un arranque en frío no duplica trabajo.
 */
export async function getDb(): Promise<Db> {
  const db = await getClientDb();

  indexesReady ??= ensureIndexes(db).catch((error: unknown) => {
    indexesReady = undefined;
    throw error;
  });

  await indexesReady;
  return db;
}

export async function closeMongoClient(): Promise<void> {
  const pending = globalForMongo.__epsilonMongoClient;

  if (!pending) {
    return;
  }

  globalForMongo.__epsilonMongoClient = undefined;
  indexesReady = undefined;
  const client = await pending.catch(() => undefined);
  await client?.close();
}

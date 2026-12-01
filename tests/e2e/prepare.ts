import { MongoClient } from 'mongodb';
import { seedDatabase } from '../../src/db/seed.ts';
import {
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  E2E_MONGODB_DB,
} from './config.ts';

/**
 * Recrea la base de la suite antes de cada corrida. El nombre debe terminar en
 * `_e2e` para que un error de configuración no pueda borrar una base real.
 */
const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error('MONGODB_URI no está configurada: la suite no puede sembrar la base.');
}

if (!E2E_MONGODB_DB.endsWith('_e2e')) {
  throw new Error(`La base de la suite debe terminar en _e2e, no "${E2E_MONGODB_DB}".`);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8_000 });
await client.connect();

try {
  const db = client.db(E2E_MONGODB_DB);

  await db.dropDatabase();
  await seedDatabase(db, {
    adminEmail: E2E_ADMIN_EMAIL,
    adminPassword: E2E_ADMIN_PASSWORD,
  });

  console.log(`Base "${E2E_MONGODB_DB}" recreada y sembrada para Playwright.`);
} finally {
  await client.close();
}

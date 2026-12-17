import { backfillDiscovery } from './backfill.ts';
import { closeMongoClient, getDb, getMongoClient } from './client.ts';
import { seedDatabase } from './seed.ts';
import { getEnv } from '../lib/env.ts';

const command = process.argv[2];

async function check(): Promise<void> {
  const client = await getMongoClient();
  const { MONGODB_DB } = getEnv();

  await client.db(MONGODB_DB).command({ ping: 1 });
  console.log(`Conexión verificada con la base "${MONGODB_DB}".`);
}

async function seed(): Promise<void> {
  const env = getEnv();

  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('Faltan ADMIN_EMAIL o ADMIN_PASSWORD en el entorno.');
  }

  const db = await getDb();
  const result = await seedDatabase(db, {
    adminEmail: env.ADMIN_EMAIL,
    adminPassword: env.ADMIN_PASSWORD,
  });

  console.log(
    `Semilla aplicada: admin ${result.adminCreated ? 'creado' : 'ya existía'}, ` +
      `${result.postsCreated.length} entradas nuevas.`,
  );

  if (env.ADMIN_PASSWORD.length < 12) {
    console.log('La contraseña es corta: se exigirá cambiarla al iniciar sesión.');
  }
}

async function backfill(): Promise<void> {
  const db = await getDb();
  const result = await backfillDiscovery(db);

  console.log(
    `Backfill aplicado: ${result.scanned} entradas revisadas, ` +
      `${result.updated} con texto de búsqueda actualizado.`,
  );
}

async function main(): Promise<void> {
  switch (command) {
    case 'check':
      await check();
      break;
    case 'seed':
      await seed();
      break;
    case 'backfill':
      await backfill();
      break;
    default:
      throw new Error(
        `Comando desconocido: ${command ?? '(vacío)'}. Usa "check", "seed" o "backfill".`,
      );
  }
}

try {
  await main();
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await closeMongoClient();
}

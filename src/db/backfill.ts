import type { Db } from 'mongodb';
import { buildSearchText } from '../modules/content/search-text.ts';
import { getCollections } from './collections.ts';
import { ensureIndexes } from './indexes.ts';

export interface BackfillResult {
  scanned: number;
  updated: number;
}

/**
 * Mantenimiento idempotente para entornos existentes: asegura los índices y
 * reconstruye `searchText` desde los bloques canónicos. No toca el contenido ni
 * los metadatos; ejecutarlo dos veces seguidas no actualiza nada la segunda.
 */
export async function backfillDiscovery(db: Db): Promise<BackfillResult> {
  await ensureIndexes(db);

  const { posts } = getCollections(db);
  const cursor = posts.find(
    {},
    { projection: { content: 1, contentSchemaVersion: 1, searchText: 1 } },
  );
  let scanned = 0;
  let updated = 0;

  for await (const post of cursor) {
    scanned += 1;
    const searchText = buildSearchText(post);

    if (post.searchText !== searchText) {
      await posts.updateOne({ _id: post._id }, { $set: { searchText } });
      updated += 1;
    }
  }

  return { scanned, updated };
}

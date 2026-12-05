import { NextResponse } from 'next/server';
import { getClientDb } from '@/db/client';
import { getBuildInfo } from '@/lib/build-info';
import { checkDatabase } from '@/lib/health';
import { log } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * Comprobación de salud para el monitoreo externo: confirma que la app responde
 * y que Atlas contesta un `ping` dentro de dos segundos. Devuelve 503 cuando la
 * base no está disponible, sin exponer detalles de la conexión.
 */
export async function GET() {
  const startedAt = performance.now();
  const { version, commit } = getBuildInfo();
  const databaseUp = await checkDatabase(getClientDb);

  if (!databaseUp) {
    log('error', 'health.database_unavailable', { version, commit });
  }

  return NextResponse.json(
    {
      status: databaseUp ? 'ok' : 'unavailable',
      database: databaseUp ? 'up' : 'down',
      version,
      commit,
      durationMs: Math.round(performance.now() - startedAt),
    },
    {
      status: databaseUp ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

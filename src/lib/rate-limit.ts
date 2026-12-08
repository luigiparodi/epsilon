import { MongoServerError, ObjectId, type Db } from 'mongodb';
import { getCollections } from '@/db/collections';

export interface RateLimitOptions {
  /** Clave opaca y estable; nunca debe contener correo ni IP en claro. */
  key: string;
  windowMs: number;
  max: number;
  now?: Date;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

/**
 * Contador de ventana fija en MongoDB. La ventana se alinea con múltiplos de
 * `windowMs`, así que dos peticiones simultáneas compiten por el mismo
 * documento y el índice único evita duplicados.
 */
export async function consumeRateLimit(
  db: Db,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const now = options.now ?? new Date();
  const windowStart = new Date(Math.floor(now.getTime() / options.windowMs) * options.windowMs);
  const expiresAt = new Date(windowStart.getTime() + options.windowMs * 2);
  const { rateLimits } = getCollections(db);

  const update = {
    $inc: { count: 1 },
    $setOnInsert: {
      _id: new ObjectId(),
      key: options.key,
      windowStart,
      expiresAt,
    },
  };

  let document;

  try {
    document = await rateLimits.findOneAndUpdate(
      { key: options.key, windowStart },
      update,
      { upsert: true, returnDocument: 'after' },
    );
  } catch (error) {
    // Dos upserts simultáneos sobre la misma ventana pueden chocar con el
    // índice único; el segundo reintenta como actualización normal.
    if (!(error instanceof MongoServerError) || error.code !== 11000) {
      throw error;
    }

    document = await rateLimits.findOneAndUpdate(
      { key: options.key, windowStart },
      { $inc: { count: 1 } },
      { returnDocument: 'after' },
    );
  }

  const count = document?.count ?? 1;
  const remaining = Math.max(0, options.max - count);

  return {
    allowed: count <= options.max,
    remaining,
    retryAfterMs: Math.max(0, windowStart.getTime() + options.windowMs - now.getTime()),
  };
}

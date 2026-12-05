import type { Db } from 'mongodb';

/** Presupuesto total de la comprobación de salud. */
export const HEALTH_TIMEOUT_MS = 2_000;

type PingableDb = Pick<Db, 'command'>;

/**
 * Resuelve con `true` solo si la conexión y el `ping` terminan dentro del
 * presupuesto. La carrera contra el temporizador evita que una conexión
 * colgada bloquee la respuesta más allá de dos segundos; `maxTimeMS` acota
 * además el trabajo del lado del servidor.
 */
export async function checkDatabase(
  connect: () => Promise<PingableDb>,
  timeoutMs = HEALTH_TIMEOUT_MS,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Tiempo de espera agotado al comprobar la base.'));
    }, timeoutMs);
  });

  try {
    const check = (async () => {
      const db = await connect();
      await db.command({ ping: 1 }, { timeoutMS: timeoutMs });
      return true;
    })();

    return await Promise.race([check, timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

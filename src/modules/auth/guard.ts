import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { readSessionToken } from './cookie';
import { findSessionByToken, type SessionWithAccount } from './session';

/** Sesión de la petición actual, memoizada para no repetir consultas en un render. */
export const getCurrentSession = cache(async (): Promise<SessionWithAccount | null> => {
  const token = await readSessionToken();

  if (!token) {
    return null;
  }

  return findSessionByToken(await getDb(), token);
});

/** Exige una sesión de administrador; redirige al acceso en caso contrario. */
export async function requireAdmin(): Promise<SessionWithAccount> {
  const session = await getCurrentSession();

  if (!session) {
    redirect('/login');
  }

  if (session.account.role !== 'admin') {
    redirect('/');
  }

  return session;
}

/** Como `requireAdmin`, pero deja pasar cualquier cuenta autenticada. */
export async function requireAccount(): Promise<SessionWithAccount> {
  const session = await getCurrentSession();

  if (!session) {
    redirect('/login');
  }

  return session;
}

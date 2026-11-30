'use server';

import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { deleteSessionCookie, readSessionToken } from '@/modules/auth/cookie';
import { revokeSession } from '@/modules/auth/session';

export async function logout(): Promise<void> {
  const token = await readSessionToken();

  if (token) {
    try {
      await revokeSession(await getDb(), token);
    } catch (error) {
      console.error('No se pudo revocar la sesión al cerrar sesión.', error);
    }
  }

  await deleteSessionCookie();
  redirect('/');
}

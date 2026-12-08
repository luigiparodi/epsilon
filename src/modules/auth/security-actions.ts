'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import type { SecurityActionState } from './account-state';
import { deleteSessionCookie } from './cookie';
import { recordAccountEvent } from './events';
import { getCurrentSession } from './guard';
import { revokeAllAccountSessions, revokeOtherSessions } from './sessions';

export async function revokeOtherSessionsAction(
  _state: SecurityActionState | undefined,
  _formData: FormData,
): Promise<SecurityActionState> {
  void _state;
  void _formData;
  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para gestionar tus sesiones.' };
  }

  try {
    const db = await getDb();
    const revoked = await revokeOtherSessions(
      db,
      session.account._id,
      session.session._id,
    );
    await recordAccountEvent(db, {
      type: 'sessions_revoked_others',
      accountId: session.account._id,
    });
    revalidatePath('/account/security');

    return {
      ok: true,
      message:
        revoked === 0
          ? 'No había otras sesiones abiertas.'
          : `Cerramos ${revoked} ${revoked === 1 ? 'sesión' : 'sesiones'}.`,
    };
  } catch (error) {
    console.error('No se pudieron cerrar las otras sesiones.', error);
    return { error: 'No pudimos cerrar las sesiones. Intenta de nuevo en unos minutos.' };
  }
}

/** Cierra todas las sesiones, incluida la actual, y vuelve a la invitación. */
export async function revokeAllSessionsAction(
  _state: SecurityActionState | undefined,
  _formData: FormData,
): Promise<SecurityActionState> {
  void _state;
  void _formData;
  const session = await getCurrentSession();

  if (!session) {
    redirect('/account');
  }

  try {
    const db = await getDb();
    await revokeAllAccountSessions(db, session.account._id);
    await recordAccountEvent(db, {
      type: 'sessions_revoked_all',
      accountId: session.account._id,
    });
  } catch (error) {
    console.error('No se pudieron cerrar todas las sesiones.', error);
    return { error: 'No pudimos cerrar las sesiones. Intenta de nuevo en unos minutos.' };
  }

  await deleteSessionCookie();
  redirect('/account');
}

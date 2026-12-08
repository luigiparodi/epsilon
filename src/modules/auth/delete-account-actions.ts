'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { consumeRateLimit } from '@/lib/rate-limit';
import type { DeleteAccountState } from './account-state';
import { deleteSessionCookie } from './cookie';
import { deleteMemberAccount } from './delete-account';
import { getCurrentSession } from './guard';
import { verifyPassword } from './password';

const WINDOW_MS = 60 * 60 * 1_000;
const DELETE_ATTEMPTS = 5;
const CONFIRMATION = 'ELIMINAR';

const deleteSchema = z.object({
  password: z.string().min(1, 'Ingresa tu contraseña.'),
  confirmation: z.string().trim().min(1, 'Escribe la frase de confirmación.'),
});

export async function deleteAccount(
  _state: DeleteAccountState | undefined,
  formData: FormData,
): Promise<DeleteAccountState> {
  const parsed = deleteSchema.safeParse({
    password: formData.get('password') ?? '',
    confirmation: formData.get('confirmation') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        password: fieldErrors.password?.[0],
        confirmation: fieldErrors.confirmation?.[0],
      },
    };
  }

  if (parsed.data.confirmation.trim().toUpperCase() !== CONFIRMATION) {
    return {
      fieldErrors: {
        confirmation: `Escribe ${CONFIRMATION} para confirmar la baja.`,
      },
    };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para eliminar tu cuenta.' };
  }

  if (session.account.role === 'admin') {
    return {
      error:
        'La cuenta administradora no puede eliminarse por autoservicio: el blog quedaría sin autor.',
    };
  }

  try {
    const db = await getDb();
    const limit = await consumeRateLimit(db, {
      key: `account-delete:${session.account._id.toString()}`,
      windowMs: WINDOW_MS,
      max: DELETE_ATTEMPTS,
    });

    if (!limit.allowed) {
      return { error: 'Demasiados intentos. Espera una hora antes de volver a intentarlo.' };
    }

    if (!(await verifyPassword(session.account.passwordHash, parsed.data.password))) {
      return { fieldErrors: { password: 'La contraseña no es correcta.' } };
    }

    const result = await deleteMemberAccount(db, session.account._id);

    if (!result.ok) {
      return {
        error:
          result.reason === 'admin'
            ? 'La cuenta administradora no puede eliminarse por autoservicio.'
            : 'La cuenta ya no está activa.',
      };
    }
  } catch (error) {
    console.error('No se pudo eliminar la cuenta.', error);
    return { error: 'No pudimos completar la baja. Intenta de nuevo en unos minutos.' };
  }

  await deleteSessionCookie();
  redirect('/account/deleted');
}

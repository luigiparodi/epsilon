import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { writeSessionCookie } from './cookie';
import { recordAccountEventSafely } from './events';
import { requireAccount } from './guard';
import { hashPassword, verifyPassword } from './password';
import { MIN_PASSWORD_LENGTH } from './policy';
import { createSession, revokeAllSessions } from './session';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Ingresa tu contraseña actual.'),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`),
    confirmPassword: z.string().min(1, 'Repite la contraseña nueva.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export interface PasswordState {
  fieldErrors?: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  };
}

/**
 * Cambia la contraseña de la cuenta con sesión abierta. Renueva la sesión actual
 * y cierra las demás; el destino queda a cargo de la ruta que invoca.
 */
export async function changePasswordForCurrentAccount(
  formData: FormData,
  successPath: string,
): Promise<PasswordState> {
  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get('currentPassword') ?? '',
    newPassword: formData.get('newPassword') ?? '',
    confirmPassword: formData.get('confirmPassword') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        currentPassword: fieldErrors.currentPassword?.[0],
        newPassword: fieldErrors.newPassword?.[0],
        confirmPassword: fieldErrors.confirmPassword?.[0],
      },
    };
  }

  const { account } = await requireAccount();
  const db = await getDb();
  const { accounts } = getCollections(db);

  const valid = await verifyPassword(account.passwordHash, parsed.data.currentPassword);

  if (!valid) {
    return {
      fieldErrors: { currentPassword: 'La contraseña actual no es correcta.' },
    };
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return {
      fieldErrors: { newPassword: 'Elige una contraseña distinta de la actual.' },
    };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  await accounts.updateOne(
    { _id: account._id },
    { $set: { passwordHash, mustChangePassword: false, updatedAt: new Date() } },
  );

  await revokeAllSessions(db, account._id);

  const userAgent = (await headers()).get('user-agent') ?? undefined;
  const session = await createSession(db, account._id, { userAgent });
  await writeSessionCookie(session.token, session.expiresAt);
  await recordAccountEventSafely(db, { type: 'password_changed', accountId: account._id });

  redirect(successPath);
}

'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { requireAccount } from '@/modules/auth/guard';
import { writeSessionCookie } from '@/modules/auth/cookie';
import { hashPassword, verifyPassword } from '@/modules/auth/password';
import { MIN_PASSWORD_LENGTH } from '@/modules/auth/policy';
import { createSession, revokeAllSessions } from '@/modules/auth/session';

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

export async function changePassword(
  _state: PasswordState | undefined,
  formData: FormData,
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

  redirect('/admin?cambiada=1');
}

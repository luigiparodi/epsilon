'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';
import type { ProfileActionState, VerificationActionState } from './account-state';
import { getCurrentSession } from './guard';
import { issueEmailVerificationToken } from './verification';
import { sendVerificationEmail } from './verification-email';

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Usa al menos 2 caracteres.')
    .max(40, 'Usa como máximo 40 caracteres.'),
  bio: z
    .string()
    .trim()
    .max(280, 'La biografía no puede superar los 280 caracteres.'),
});

const VERIFICATION_WINDOW_MS = 60 * 60 * 1_000;
const VERIFICATIONS_PER_ACCOUNT = 3;

export async function updateProfile(
  _state: ProfileActionState | undefined,
  formData: FormData,
): Promise<ProfileActionState> {
  const parsed = profileSchema.safeParse({
    displayName: formData.get('displayName') ?? '',
    bio: formData.get('bio') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        displayName: fieldErrors.displayName?.[0],
        bio: fieldErrors.bio?.[0],
      },
    };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para actualizar tu perfil.' };
  }

  const { accounts } = getCollections(await getDb());
  const displayName = parsed.data.displayName.replace(/\s+/gu, ' ').trim();
  const bio = parsed.data.bio.replace(/\s+/gu, ' ').trim();

  await accounts.updateOne(
    { _id: session.account._id, status: 'active' },
    {
      $set: {
        displayName,
        ...(bio ? { bio } : {}),
        updatedAt: new Date(),
      },
      ...(!bio ? { $unset: { bio: '' } } : {}),
    },
  );

  revalidatePath('/account');
  return { ok: true };
}

/** Reenvía el enlace de verificación con límite por cuenta. */
export async function resendVerificationEmail(
  _state: VerificationActionState | undefined,
  _formData: FormData,
): Promise<VerificationActionState> {
  void _state;
  void _formData;
  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para reenviar la verificación.' };
  }

  const { account } = session;

  if (account.role === 'admin' || account.emailVerifiedAt) {
    return { ok: true, message: 'Tu correo ya está verificado.' };
  }

  if (!account.email) {
    return { error: 'La cuenta no tiene un correo asociado.' };
  }

  const db = await getDb();
  const limit = await consumeRateLimit(db, {
    key: `verification:${account._id.toString()}`,
    windowMs: VERIFICATION_WINDOW_MS,
    max: VERIFICATIONS_PER_ACCOUNT,
  });

  if (!limit.allowed) {
    return { error: 'Pediste varios enlaces seguidos. Espera una hora antes de reintentar.' };
  }

  const token = await issueEmailVerificationToken(db, account._id);
  const delivery = await sendVerificationEmail({
    to: account.email,
    displayName: account.displayName,
    token,
  });

  if (!delivery.delivered && getEnv().APP_ENV === 'production') {
    return { error: 'No pudimos enviar el correo. Intenta de nuevo en unos minutos.' };
  }

  return {
    ok: true,
    delivered: delivery.delivered,
    ...(!delivery.delivered ? { devHint: true } : {}),
    message: delivery.delivered
      ? 'Te enviamos un enlace nuevo. Revisa tu correo.'
      : 'El enlace nuevo se generó en el servidor.',
  };
}

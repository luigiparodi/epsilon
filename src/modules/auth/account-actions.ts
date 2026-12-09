'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import type { ProfileActionState } from './account-state';
import { getCurrentSession } from './guard';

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

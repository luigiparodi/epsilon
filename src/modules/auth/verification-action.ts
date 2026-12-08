'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { recordAccountEventSafely } from './events';
import { consumeEmailVerificationToken } from './verification';

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{20,200}$/;

/**
 * Consume el enlace desde una acción POST y no durante el render. Así un
 * escáner de correo que abre el enlace no quema el token de la persona.
 */
export async function confirmEmailVerification(formData: FormData): Promise<void> {
  const raw = formData.get('token');
  const token = typeof raw === 'string' ? raw.trim() : '';

  if (!TOKEN_SHAPE.test(token)) {
    redirect('/verify-email?estado=invalid');
  }

  let result: Awaited<ReturnType<typeof consumeEmailVerificationToken>>;

  try {
    result = await consumeEmailVerificationToken(await getDb(), token);
  } catch (error) {
    console.error('No se pudo verificar el correo.', error);
    redirect('/verify-email?estado=invalid');
  }

  if (!result.ok) {
    redirect(`/verify-email?estado=${result.reason}`);
  }

  await recordAccountEventSafely(await getDb(), {
    type: 'email_verified',
    accountId: result.account._id,
  });

  revalidatePath('/account');
  redirect('/verify-email?estado=ok');
}

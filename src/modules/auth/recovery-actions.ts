'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { getCollections } from '@/db/collections';
import { consumeRateLimit } from '@/lib/rate-limit';
import type { ForgotPasswordState, ResetPasswordState } from './account-state';
import { writeSessionCookie } from './cookie';
import { normalizeEmail } from './email';
import { recordAccountEventSafely } from './events';
import { attemptKey, requestOrigin } from './login';
import { consumePasswordReset, issuePasswordResetToken } from './password-reset';
import { MIN_PASSWORD_LENGTH } from './policy';
import { sendPasswordResetEmail } from './recovery-email';
import { createSession } from './session';

const WINDOW_MS = 60 * 60 * 1_000;
const RESETS_PER_ORIGIN = 10;
const RESETS_PER_ACCOUNT = 3;
const RESET_ATTEMPTS_PER_ORIGIN = 20;

const GENERIC_MESSAGE =
  'Si ese correo tiene una cuenta, te enviamos un enlace para crear una contraseña nueva.';

const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Ingresa tu correo.')
    .max(254, 'El correo es demasiado largo.')
    .email('Ingresa un correo válido.'),
});

const resetSchema = z
  .object({
    token: z.string().trim().min(20, 'El enlace no es válido.').max(200),
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      .max(200, 'La contraseña es demasiado larga.'),
    confirmPassword: z.string().min(1, 'Repite la contraseña.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

/**
 * Solicita un enlace de recuperación. La respuesta es siempre la misma exista
 * o no la cuenta; solo se envía correo y se registra el evento cuando existe.
 */
export async function requestPasswordReset(
  _state: ForgotPasswordState | undefined,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const parsed = emailSchema.safeParse({
    email: formData.get('email') ?? '',
  });

  if (!parsed.success) {
    return {
      fieldErrors: { email: parsed.error.flatten().fieldErrors.email?.[0] },
    };
  }

  try {
    const db = await getDb();
    const origin = requestOrigin(await headers());
    const originLimit = await consumeRateLimit(db, {
      key: `password-reset:origin:${attemptKey('origin', origin)}`,
      windowMs: WINDOW_MS,
      max: RESETS_PER_ORIGIN,
    });

    if (!originLimit.allowed) {
      return { ok: true, message: GENERIC_MESSAGE };
    }

    const { accounts } = getCollections(db);
    const account = await accounts.findOne({
      emailKey: normalizeEmail(parsed.data.email),
      status: 'active',
    });

    if (account) {
      const accountLimit = await consumeRateLimit(db, {
        key: `password-reset:${account._id.toString()}`,
        windowMs: WINDOW_MS,
        max: RESETS_PER_ACCOUNT,
      });

      if (accountLimit.allowed && account.email) {
        const token = await issuePasswordResetToken(db, account._id);
        await recordAccountEventSafely(db, {
          type: 'password_reset_requested',
          accountId: account._id,
        });
        await sendPasswordResetEmail({
          to: account.email,
          displayName: account.displayName,
          token,
        });
      }
    }
  } catch (error) {
    console.error('No se pudo procesar la solicitud de recuperación.', error);
  }

  return { ok: true, message: GENERIC_MESSAGE };
}

/**
 * Consume el token y deja la sesión nueva abierta. Las sesiones anteriores ya
 * fueron revocadas por el dominio antes de llegar aquí.
 */
export async function resetPassword(
  _state: ResetPasswordState | undefined,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetSchema.safeParse({
    token: formData.get('token') ?? '',
    password: formData.get('password') ?? '',
    confirmPassword: formData.get('confirmPassword') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        password: fieldErrors.password?.[0],
        confirmPassword: fieldErrors.confirmPassword?.[0],
      },
    };
  }

  let destination: string;

  try {
    const db = await getDb();
    const requestHeaders = await headers();
    const origin = requestOrigin(requestHeaders);
    const limit = await consumeRateLimit(db, {
      key: `password-reset-consume:origin:${attemptKey('origin', origin)}`,
      windowMs: WINDOW_MS,
      max: RESET_ATTEMPTS_PER_ORIGIN,
    });

    if (!limit.allowed) {
      return { error: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.' };
    }

    const result = await consumePasswordReset(
      db,
      parsed.data.token,
      parsed.data.password,
    );

    if (!result.ok) {
      return {
        error:
          result.reason === 'expired'
            ? 'El enlace caducó. Pide uno nuevo desde la recuperación de acceso.'
            : result.reason === 'used'
              ? 'Ese enlace ya se usó. Pide uno nuevo desde la recuperación de acceso.'
              : 'El enlace no es válido. Pide uno nuevo desde la recuperación de acceso.',
      };
    }

    const session = await createSession(db, result.account._id, {
      userAgent: requestHeaders.get('user-agent') ?? undefined,
    });
    await writeSessionCookie(session.token, session.expiresAt);

    destination =
      result.account.role === 'admin' ? '/admin' : '/account?restablecido=1';
  } catch (error) {
    console.error('No se pudo restablecer el acceso.', error);
    return { error: 'No pudimos completar el cambio. Intenta de nuevo en unos minutos.' };
  }

  redirect(destination);
}

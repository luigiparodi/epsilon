'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { getCollections } from '@/db/collections';
import { getEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';
import type {
  EmailChangeConfirmState,
  EmailChangeRequestState,
} from './account-state';
import { consumeEmailChange, issueEmailChangeToken } from './email-change';
import { DOMAIN_ERROR, isAllowedEmailDomain, normalizeEmail } from './email';
import { domainAcceptsMail } from './email-dns';
import { recordAccountEventSafely } from './events';
import { getCurrentSession } from './guard';
import { attemptKey, requestOrigin } from './login';
import { verifyPassword } from './password';
import {
  sendEmailChangeVerificationEmail,
  sendEmailChangedNotice,
} from './recovery-email';

const WINDOW_MS = 60 * 60 * 1_000;
const CHANGES_PER_ACCOUNT = 3;
const CONFIRM_ATTEMPTS_PER_ORIGIN = 20;

const requestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Ingresa el correo nuevo.')
    .max(254, 'El correo es demasiado largo.')
    .email('Ingresa un correo válido.'),
  password: z.string().min(1, 'Ingresa tu contraseña actual.'),
});

const confirmSchema = z.object({
  token: z.string().trim().min(20, 'El enlace no es válido.').max(200),
});

export async function requestEmailChange(
  _state: EmailChangeRequestState | undefined,
  formData: FormData,
): Promise<EmailChangeRequestState> {
  const parsed = requestSchema.safeParse({
    email: formData.get('email') ?? '',
    password: formData.get('password') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      },
    };
  }

  const session = await getCurrentSession();

  if (!session) {
    return { error: 'Inicia sesión para cambiar tu correo.' };
  }

  const { account } = session;
  const email = normalizeEmail(parsed.data.email);

  if (!account.email || email === normalizeEmail(account.email)) {
    return { fieldErrors: { email: 'Escribe una dirección distinta de la actual.' } };
  }

  if (!isAllowedEmailDomain(email)) {
    return { fieldErrors: { email: DOMAIN_ERROR } };
  }

  const domain = email.slice(email.lastIndexOf('@') + 1);

  if (!(await domainAcceptsMail(domain))) {
    return {
      fieldErrors: {
        email: 'Ese dominio no parece recibir correos. Revisa la dirección.',
      },
    };
  }

  let db;

  try {
    db = await getDb();
  } catch (error) {
    console.error('No se pudo conectar con la base al cambiar el correo.', error);
    return { error: 'No pudimos conectar con el servicio. Intenta de nuevo en unos segundos.' };
  }

  const { accounts } = getCollections(db);
  const owned = await accounts.findOne({ emailKey: email });

  if (owned) {
    return {
      fieldErrors: { email: 'Ese correo ya está en uso. Prueba con otra dirección.' },
    };
  }

  const limit = await consumeRateLimit(db, {
    key: `email-change:${account._id.toString()}`,
    windowMs: WINDOW_MS,
    max: CHANGES_PER_ACCOUNT,
  });

  if (!limit.allowed) {
    return { error: 'Pediste varios cambios seguidos. Espera una hora antes de reintentar.' };
  }

  if (!(await verifyPassword(account.passwordHash, parsed.data.password))) {
    return { fieldErrors: { password: 'La contraseña no es correcta.' } };
  }

  try {
    const token = await issueEmailChangeToken(db, { accountId: account._id, email });
    await recordAccountEventSafely(db, {
      type: 'email_change_requested',
      accountId: account._id,
    });
    const delivery = await sendEmailChangeVerificationEmail({
      to: email,
      displayName: account.displayName,
      token,
    });

    if (!delivery.delivered && getEnv().APP_ENV === 'production') {
      return { error: 'No pudimos enviar el correo. Intenta de nuevo en unos minutos.' };
    }

    revalidatePath('/account');
    revalidatePath('/account/email');

    return {
      ok: true,
      pendingEmail: email,
      delivered: delivery.delivered,
      ...(!delivery.delivered ? { devHint: true } : {}),
      message: delivery.delivered
        ? 'Te enviamos un enlace al correo nuevo. Ábrelo para confirmar el cambio.'
        : 'El enlace se generó en el servidor.',
    };
  } catch (error) {
    console.error('No se pudo solicitar el cambio de correo.', error);
    return { error: 'No pudimos preparar el cambio. Intenta de nuevo en unos minutos.' };
  }
}

export async function confirmEmailChange(
  _state: EmailChangeConfirmState | undefined,
  formData: FormData,
): Promise<EmailChangeConfirmState> {
  const parsed = confirmSchema.safeParse({
    token: formData.get('token') ?? '',
  });

  if (!parsed.success) {
    return { error: 'El enlace no es válido.' };
  }

  let result;

  try {
    const db = await getDb();
    const origin = requestOrigin(await headers());
    const limit = await consumeRateLimit(db, {
      key: `email-change-consume:origin:${attemptKey('origin', origin)}`,
      windowMs: WINDOW_MS,
      max: CONFIRM_ATTEMPTS_PER_ORIGIN,
    });

    if (!limit.allowed) {
      return { error: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.' };
    }

    result = await consumeEmailChange(db, parsed.data.token);

    if (result.ok && result.previousEmail) {
      await sendEmailChangedNotice({
        to: result.previousEmail,
        displayName: result.account.displayName,
      }).catch((error: unknown) => {
        console.error('No se pudo avisar al correo anterior del cambio.', error);
      });
    }

    revalidatePath('/account');
    revalidatePath('/account/email');
  } catch (error) {
    console.error('No se pudo confirmar el cambio de correo.', error);
    return { error: 'No pudimos confirmar el cambio. Intenta de nuevo en unos minutos.' };
  }

  if (result.ok) {
    return { ok: true };
  }

  return {
    error:
      result.reason === 'taken'
        ? 'Ese correo ya no está disponible. Empieza de nuevo desde tu cuenta.'
        : result.reason === 'expired'
          ? 'El enlace caducó. Pide otro desde tu cuenta.'
          : result.reason === 'used'
            ? 'Ese enlace ya se usó. Pide otro desde tu cuenta.'
            : 'El enlace no es válido. Pide otro desde tu cuenta.',
  };
}

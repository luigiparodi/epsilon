'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { writeSessionCookie } from '@/modules/auth/cookie';
import { domainAcceptsMail } from '@/modules/auth/email-dns';
import { DOMAIN_ERROR, emailDomain, isAllowedEmailDomain, normalizeEmail } from '@/modules/auth/email';
import { MIN_PASSWORD_LENGTH } from '@/modules/auth/policy';
import { createMemberAccount } from '@/modules/auth/register';
import { createSession } from '@/modules/auth/session';

const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Usa al menos 2 caracteres.')
      .max(40, 'Usa como máximo 40 caracteres.'),
    email: z.string().trim().min(1, 'Ingresa tu correo.').email('Ingresa un correo válido.'),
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

export interface RegisterState {
  error?: string;
  fieldErrors?: {
    displayName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  };
}

export async function register(
  _state: RegisterState | undefined,
  formData: FormData,
): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    displayName: formData.get('displayName') ?? '',
    email: formData.get('email') ?? '',
    password: formData.get('password') ?? '',
    confirmPassword: formData.get('confirmPassword') ?? '',
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;

    return {
      fieldErrors: {
        displayName: fieldErrors.displayName?.[0],
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
        confirmPassword: fieldErrors.confirmPassword?.[0],
      },
    };
  }

  const email = normalizeEmail(parsed.data.email);
  const domain = emailDomain(email);

  if (!domain || !isAllowedEmailDomain(email)) {
    return { fieldErrors: { email: DOMAIN_ERROR } };
  }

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
    console.error('No se pudo conectar con la base al registrar una cuenta.', error);
    return { error: 'No pudimos conectar con el servicio. Intenta de nuevo en unos segundos.' };
  }

  const result = await createMemberAccount(db, {
    displayName: parsed.data.displayName,
    email,
    password: parsed.data.password,
  });

  if (!result.ok) {
    return {
      fieldErrors: {
        email: 'Ya existe una cuenta con ese correo. Inicia sesión con esa dirección.',
      },
    };
  }

  const userAgent = (await headers()).get('user-agent') ?? undefined;
  const session = await createSession(db, result.account._id, { userAgent });
  await writeSessionCookie(session.token, session.expiresAt);

  redirect('/registro/gracias');
}

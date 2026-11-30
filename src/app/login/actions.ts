'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { writeSessionCookie } from '@/modules/auth/cookie';
import { attemptLogin } from '@/modules/auth/login';
import { createSession } from '@/modules/auth/session';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Ingresá tu correo.').email('Ingresá un correo válido.'),
  password: z.string().min(1, 'Ingresá tu contraseña.'),
});

export interface LoginState {
  error?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
}

export async function login(
  _state: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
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

  let db;

  try {
    db = await getDb();
  } catch (error) {
    console.error('No se pudo conectar con la base al iniciar sesión.', error);
    return { error: 'No pudimos conectar con el servicio. Probá de nuevo en unos segundos.' };
  }

  const result = await attemptLogin(db, parsed.data.email, parsed.data.password);

  if (!result.ok) {
    return {
      error:
        result.reason === 'rate_limited'
          ? 'Demasiados intentos fallidos. Esperá unos minutos y volvé a probar.'
          : 'Correo o contraseña incorrectos.',
    };
  }

  const userAgent = (await headers()).get('user-agent') ?? undefined;
  const session = await createSession(db, result.account._id, { userAgent });
  await writeSessionCookie(session.token, session.expiresAt);

  if (result.account.role !== 'admin') {
    redirect('/');
  }

  redirect(result.account.mustChangePassword ? '/admin/cuenta' : '/admin');
}

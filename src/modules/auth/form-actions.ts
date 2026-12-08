'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { getCollections } from '@/db/collections';
import { consumeRateLimit } from '@/lib/rate-limit';
import { writeSessionCookie } from './cookie';
import { domainAcceptsMail } from './email-dns';
import { DOMAIN_ERROR, emailDomain, isAllowedEmailDomain, normalizeEmail } from './email';
import { recordAccountEventSafely } from './events';
import { attemptKey, attemptLogin, requestOrigin } from './login';
import { MIN_PASSWORD_LENGTH } from './policy';
import { sendExistingAccountNotice } from './recovery-email';
import { createMemberAccount } from './register';
import { createSession } from './session';
import { issueEmailVerificationToken } from './verification';
import { sendVerificationEmail } from './verification-email';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Ingresa tu correo.').email('Ingresa un correo válido.'),
  password: z.string().min(1, 'Ingresa tu contraseña.'),
});

export interface LoginState {
  error?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
  /** Solo en el modal: destino al que debe navegar el cliente al autenticarse. */
  redirectTo?: string;
  /** Solo en el modal de miembro: la sesión quedó abierta en la página actual. */
  authenticated?: boolean;
}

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
  /** La solicitud se aceptó; el mensaje es el mismo exista o no la cuenta. */
  submitted?: boolean;
}

async function authenticate(
  formData: FormData,
  options: { modal: boolean },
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
    return { error: 'No pudimos conectar con el servicio. Intenta de nuevo en unos segundos.' };
  }

  const requestHeaders = await headers();
  const result = await attemptLogin(db, parsed.data.email, parsed.data.password, {
    origin: requestOrigin(requestHeaders),
  });

  if (!result.ok) {
    if (result.reason === 'invalid') {
      await recordAccountEventSafely(db, { type: 'login_failed' });
    }

    return {
      error:
        result.reason === 'rate_limited'
          ? 'Demasiados intentos fallidos. Espera unos minutos y vuelve a intentarlo.'
          : 'Correo o contraseña incorrectos.',
    };
  }

  const userAgent = requestHeaders.get('user-agent') ?? undefined;
  const session = await createSession(db, result.account._id, { userAgent });
  await writeSessionCookie(session.token, session.expiresAt);

  const redirectTo =
    result.account.role !== 'admin'
      ? '/'
      : result.account.mustChangePassword
        ? '/admin/change-password'
        : '/admin';

  if (options.modal) {
    // El miembro que entra desde una nota se queda donde está: el modal solo
    // abre la sesión y la página se refresca para mostrar el formulario.
    return result.account.role === 'admin'
      ? { redirectTo }
      : { authenticated: true };
  }

  redirect(redirectTo);
}

async function createAccount(
  formData: FormData,
  options: { modal: boolean },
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

  if (result.created) {
    const verificationToken = await issueEmailVerificationToken(db, result.account._id);
    await sendVerificationEmail({
      to: result.account.email ?? email,
      displayName: result.account.displayName,
      token: verificationToken,
    });

    await recordAccountEventSafely(db, {
      type: 'registration',
      accountId: result.account._id,
    });
  } else {
    // El correo ya existe: se avisa al titular, nunca al solicitante. El límite
    // evita usar el registro para llenar de correo un buzón ajeno.
    const { accounts } = getCollections(db);
    const existing = await accounts.findOne({ emailKey: email });

    if (existing) {
      const limit = await consumeRateLimit(db, {
        key: `register-notice:${attemptKey('account', email)}`,
        windowMs: 60 * 60 * 1_000,
        max: 3,
      });

      if (limit.allowed) {
        await sendExistingAccountNotice({
          to: email,
          displayName: existing.displayName,
        });
      }
    }
  }

  // La respuesta no depende de si la cuenta existía ni de si el correo salió:
  // cualquier diferencia sería un oráculo de enumeración.
  if (options.modal) {
    return { submitted: true };
  }

  redirect('/register/success');
}

/** Acción de la página `/admin/login`; conserva la redirección del servidor. */
export async function login(
  _state: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  return authenticate(formData, { modal: false });
}

/** Acción del modal público; devuelve el destino para que el cliente navegue. */
export async function loginFromDialog(
  _state: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  return authenticate(formData, { modal: true });
}

/** Acción de la página `/register`; conserva la redirección del servidor. */
export async function register(
  _state: RegisterState | undefined,
  formData: FormData,
): Promise<RegisterState> {
  return createAccount(formData, { modal: false });
}

/** Acción del modal público; deja la sesión abierta sin cambiar de ruta. */
export async function registerFromDialog(
  _state: RegisterState | undefined,
  formData: FormData,
): Promise<RegisterState> {
  return createAccount(formData, { modal: true });
}

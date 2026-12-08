import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { Button, buttonStyles } from '@/components/ui/button';
import { getCurrentSession } from '@/modules/auth/guard';
import { confirmEmailVerification } from '@/modules/auth/verification-action';

export const metadata: Metadata = {
  title: 'Verificar correo',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES = {
  invalid: 'El enlace no es válido. Pide uno nuevo desde tu cuenta.',
  expired: 'El enlace caducó. Pide uno nuevo desde tu cuenta.',
  used: 'Este enlace ya se usó. Si tu correo no aparece verificado, pide otro desde tu cuenta.',
} as const;

type Estado = keyof typeof ERROR_MESSAGES | 'ok';

function isEstado(value: string): value is Estado {
  return value === 'ok' || Object.hasOwn(ERROR_MESSAGES, value);
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; estado?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const rawEstado = Array.isArray(params.estado) ? params.estado[0] : params.estado;
  const estado = rawEstado && isEstado(rawEstado) ? rawEstado : undefined;
  const session = await getCurrentSession();
  const ok = estado === 'ok';
  const errorMessage = estado && !ok ? ERROR_MESSAGES[estado] : null;

  return (
    <main id="main">
      <Container className="max-w-xl py-14 sm:py-20">
        <p className="text-[13px] font-medium text-accent">Verificación</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          {ok
            ? 'Correo verificado'
            : rawToken
              ? 'Confirma tu correo'
              : 'No pudimos verificar el correo'}
        </h1>

        {ok ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Tu cuenta ya está lista. Puedes comentar y responder en cualquier entrada del blog.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {session ? (
                <Link href="/account" className={buttonStyles({ size: 'md' })}>
                  Ir a mi cuenta
                </Link>
              ) : (
                <AuthDialogTrigger
                  mode="login"
                  className={buttonStyles({ size: 'md', variant: 'primary' })}
                >
                  Iniciar sesión
                </AuthDialogTrigger>
              )}
              <Link href="/blog" className={buttonStyles({ size: 'md', variant: 'ghost' })}>
                Ir a los blogs
              </Link>
            </div>
          </>
        ) : rawToken ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Confirma que este correo es tuyo para abrir los comentarios. El enlace caduca en 24
              horas y solo puede usarse una vez.
            </p>
            {errorMessage ? (
              <div className="mt-6">
                <Alert>{errorMessage}</Alert>
              </div>
            ) : null}
            <form action={confirmEmailVerification} className="mt-7">
              <input type="hidden" name="token" value={rawToken} />
              <Button type="submit" size="lg">
                Confirmar mi correo
              </Button>
            </form>
          </>
        ) : (
          <>
            <div className="mt-6">
              <Alert>
                {errorMessage ??
                  'Falta el token del enlace. Abre el enlace completo que recibiste por correo.'}
              </Alert>
            </div>
            <p className="mt-6 text-[14px] text-muted">
              {session ? (
                <Link href="/account" className="font-medium text-accent hover:underline">
                  Pedir un enlace nuevo
                </Link>
              ) : (
                <>
                  <AuthDialogTrigger
                    mode="login"
                    className="font-medium text-accent hover:underline"
                  >
                    Inicia sesión
                  </AuthDialogTrigger>{' '}
                  para pedir un enlace nuevo.
                </>
              )}
            </p>
          </>
        )}
      </Container>
    </main>
  );
}

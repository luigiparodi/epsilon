import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteAccountForm } from '@/components/account/delete-account-form';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
import { getCurrentSession } from '@/modules/auth/guard';

export const metadata: Metadata = {
  title: 'Eliminar cuenta',
  robots: { index: false, follow: false },
};

export default async function AccountDeletePage() {
  const session = await getCurrentSession();

  if (!session) {
    return (
      <main id="main">
        <Container className="max-w-xl py-14 sm:py-20">
          <p className="text-[13px] font-medium text-accent">Cuenta</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Entra para continuar</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Necesitas una sesión abierta para eliminar tu cuenta.
          </p>
          <div className="mt-7">
            <AuthDialogTrigger
              mode="login"
              className={buttonStyles({ size: 'md', variant: 'primary' })}
            >
              Ingresar
            </AuthDialogTrigger>
          </div>
        </Container>
      </main>
    );
  }

  const isAdmin = session.account.role === 'admin';

  return (
    <main id="main">
      <Container className="max-w-2xl py-14 sm:py-20">
        <p className="text-[13px] font-medium text-accent">Cuenta</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Eliminar tu cuenta</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Esta acción es inmediata e irreversible. No hay ventana de gracia ni forma de recuperar
          la cuenta después.
        </p>

        {isAdmin ? (
          <div className="mt-8">
            <Alert>
              La cuenta administradora no puede eliminarse por autoservicio. Si necesitas cerrar
              el blog, hazlo desde la operación del sitio.
            </Alert>
            <p className="mt-6 text-[13px] text-muted">
              <Link href="/account" className="font-medium text-accent hover:underline">
                Volver a tu cuenta
              </Link>
            </p>
          </div>
        ) : (
          <>
            <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
              <h2 className="text-lg font-semibold tracking-tight">Qué se elimina</h2>
              <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-muted">
                <li>Tu correo, contraseña, nombre y biografía.</li>
                <li>Todas tus sesiones y enlaces de verificación o recuperación pendientes.</li>
                <li>El acceso a tu cuenta; el correo queda libre para un registro nuevo.</li>
              </ul>
              <p className="mt-4 text-[13px] leading-relaxed text-muted">
                Tus comentarios quedan como «Comentario eliminado», con el cuerpo vacío, para no
                romper las respuestas de otras personas. No se conserva ningún vínculo con tu
                identidad.
              </p>
            </section>

            <section className="mt-8 rounded-card border border-danger/20 bg-danger-soft/50 p-5 sm:p-6">
              <h2 className="text-lg font-semibold tracking-tight">Confirma la baja</h2>
              <p className="mt-1 mb-5 text-[13px] leading-relaxed text-muted">
                Para evitar bajas accidentales, confirma con tu contraseña y la frase de abajo.
              </p>
              <DeleteAccountForm />
            </section>

            <p className="mt-8 text-[13px] text-muted">
              <Link href="/account" className="font-medium text-accent hover:underline">
                Volver a tu cuenta
              </Link>
            </p>
          </>
        )}
      </Container>
    </main>
  );
}

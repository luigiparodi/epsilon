import type { Metadata } from 'next';
import { Container } from '@/components/container';
import { requireAdmin } from '@/modules/auth/guard';
import { PasswordForm } from './password-form';

export const metadata: Metadata = {
  title: 'Cuenta',
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const { account } = await requireAdmin();

  return (
    <main id="main">
      <Container className="max-w-3xl py-12">
        <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
        <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Cuenta</p>
        <h1 className="mt-3 font-serif text-3xl tracking-tight">Tu acceso</h1>
        <p className="mt-2 text-sm text-muted">
          Sesión iniciada como <span className="text-ink">{account.email}</span>.
        </p>

        {account.mustChangePassword ? (
          <p className="mt-6 max-w-md rounded-sm border border-accent/25 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-strong">
            Estás usando la contraseña inicial. Cambiala para entrar al panel.
          </p>
        ) : null}

        <div className="mt-10 border-t border-line pt-10">
          <h2 className="font-serif text-xl tracking-tight">Cambiar contraseña</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Al guardar, se cierran las sesiones abiertas en otros dispositivos y esta se renueva.
          </p>

          <div className="mt-6">
            <PasswordForm />
          </div>
        </div>
      </Container>
    </main>
  );
}

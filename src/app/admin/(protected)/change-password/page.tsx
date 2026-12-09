import type { Metadata } from 'next';
import { PasswordForm } from '@/components/account/password-form';
import { Container } from '@/components/container';
import { requireAdmin } from '@/modules/auth/guard';
import { changePassword } from './actions';

export const metadata: Metadata = {
  title: 'Cuenta',
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const { account } = await requireAdmin();

  return (
    <main id="main">
      <Container className="max-w-3xl py-14">
        <p className="text-[13px] font-medium text-accent">Cuenta</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Tu acceso</h1>
        <p className="mt-3 text-[15px] text-muted">
          Sesión iniciada como <span className="text-ink">{account.email}</span>.
        </p>

        {account.mustChangePassword ? (
          <p className="mt-6 max-w-md rounded-field border border-accent/15 bg-accent-soft px-4 py-3 text-sm text-accent-strong">
            Estás usando la contraseña inicial. Cámbiala para entrar al panel.
          </p>
        ) : null}

        <div className="mt-10 border-t border-line pt-10">
          <h2 className="text-2xl font-semibold tracking-tight">Cambiar contraseña</h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">
            Al guardar, se cierran las sesiones abiertas en otros dispositivos y esta se renueva.
          </p>

          <div className="mt-6 rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5 sm:p-8">
            <PasswordForm action={changePassword} />
          </div>
        </div>
      </Container>
    </main>
  );
}

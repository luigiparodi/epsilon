'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, buttonStyles } from '@/components/ui/button';
import type { EmailChangeConfirmState } from '@/modules/auth/account-state';
import { confirmEmailChange } from '@/modules/auth/email-change-actions';

export function EmailChangeConfirmForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<
    EmailChangeConfirmState | undefined,
    FormData
  >(confirmEmailChange, undefined);

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">
          Tu correo cambió. Avisamos a la dirección anterior.
        </Alert>
        <p className="text-sm leading-relaxed text-muted">
          Ya puedes usar la dirección nueva para entrar. Si no reconoces el cambio, restablece tu
          acceso de inmediato.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/account" className={buttonStyles({ variant: 'primary' })}>
            Ir a mi cuenta
          </Link>
          <Link href="/forgot-password" className={buttonStyles({ variant: 'secondary' })}>
            Restablecer acceso
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}
      <input type="hidden" name="token" value={token} />
      <p className="text-sm leading-relaxed text-muted">
        Al confirmar, esta dirección pasa a ser el correo de tu cuenta. Si no esperabas este
        cambio, cierra esta página y revisa tu cuenta.
      </p>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Confirmando…' : 'Confirmar mi correo nuevo'}
        </Button>
      </div>
    </form>
  );
}

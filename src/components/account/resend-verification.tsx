'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { VerificationActionState } from '@/modules/auth/account-state';
import { resendVerificationEmail } from '@/modules/auth/account-actions';

export function ResendVerification() {
  const [state, action, pending] = useActionState<
    VerificationActionState | undefined,
    FormData
  >(resendVerificationEmail, undefined);

  return (
    <form action={action} className="mt-4">
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {state?.ok ? (
        <div className="mb-3">
          <Alert tone="success">
            {state.message}
            {state.devHint
              ? ' En desarrollo, el enlace aparece en la consola del servidor.'
              : null}
          </Alert>
        </div>
      ) : null}
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? 'Enviando…' : 'Reenviar verificación'}
      </Button>
    </form>
  );
}

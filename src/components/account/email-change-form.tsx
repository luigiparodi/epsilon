'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { EmailChangeRequestState } from '@/modules/auth/account-state';
import { requestEmailChange } from '@/modules/auth/email-change-actions';

export function EmailChangeForm() {
  const [state, action, pending] = useActionState<
    EmailChangeRequestState | undefined,
    FormData
  >(requestEmailChange, undefined);
  const emailError = state?.fieldErrors?.email;
  const passwordError = state?.fieldErrors?.password;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.ok ? (
        <Alert tone="success">
          {state.message}
          {state.devHint
            ? ' En desarrollo, el enlace aparece en la consola del servidor.'
            : null}
        </Alert>
      ) : null}
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email-change-email" className="text-[13px] font-medium text-ink-soft">
          Correo nuevo
        </label>
        <Input
          id="email-change-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? 'email-change-email-error' : 'email-change-hint'}
        />
        <p id="email-change-hint" className="text-[12px] text-muted">
          Te enviaremos un enlace de confirmación. El cambio no se aplica hasta que lo abras.
        </p>
        {emailError ? (
          <p id="email-change-email-error" role="alert" className="text-[12px] text-danger">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="email-change-password"
          className="text-[13px] font-medium text-ink-soft"
        >
          Contraseña actual
        </label>
        <Input
          id="email-change-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? 'email-change-password-error' : undefined}
        />
        {passwordError ? (
          <p id="email-change-password-error" role="alert" className="text-[12px] text-danger">
            {passwordError}
          </p>
        ) : null}
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Enviando…' : 'Enviar enlace de confirmación'}
        </Button>
      </div>
    </form>
  );
}

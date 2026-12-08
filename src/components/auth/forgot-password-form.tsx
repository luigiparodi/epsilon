'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ForgotPasswordState } from '@/modules/auth/account-state';
import { requestPasswordReset } from '@/modules/auth/recovery-actions';

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<
    ForgotPasswordState | undefined,
    FormData
  >(requestPasswordReset, undefined);
  const emailError = state?.fieldErrors?.email;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.ok && state.message ? <Alert tone="success">{state.message}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="forgot-email" className="text-[13px] font-medium text-ink-soft">
          Correo
        </label>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? 'forgot-email-error' : undefined}
        />
        {emailError ? (
          <p id="forgot-email-error" role="alert" className="text-[12px] text-danger">
            {emailError}
          </p>
        ) : null}
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Enviando…' : 'Enviar enlace'}
        </Button>
      </div>
    </form>
  );
}

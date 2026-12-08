'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ResetPasswordState } from '@/modules/auth/account-state';
import { resetPassword } from '@/modules/auth/recovery-actions';

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<
    ResetPasswordState | undefined,
    FormData
  >(resetPassword, undefined);
  const passwordError = state?.fieldErrors?.password;
  const confirmError = state?.fieldErrors?.confirmPassword;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}
      <input type="hidden" name="token" value={token} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reset-password" className="text-[13px] font-medium text-ink-soft">
          Nueva contraseña
        </label>
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={200}
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? 'reset-password-error' : 'reset-password-hint'}
        />
        <p id="reset-password-hint" className="text-[12px] text-muted">
          Al menos 12 caracteres. No se puede recuperar: guárdala en un lugar seguro.
        </p>
        {passwordError ? (
          <p id="reset-password-error" role="alert" className="text-[12px] text-danger">
            {passwordError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reset-confirm" className="text-[13px] font-medium text-ink-soft">
          Repite la contraseña
        </label>
        <Input
          id="reset-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={confirmError ? true : undefined}
          aria-describedby={confirmError ? 'reset-confirm-error' : undefined}
        />
        {confirmError ? (
          <p id="reset-confirm-error" role="alert" className="text-[12px] text-danger">
            {confirmError}
          </p>
        ) : null}
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </div>

      <p className="text-[12px] text-muted">
        Al guardar, cerraremos todas las sesiones abiertas de tu cuenta.
      </p>
    </form>
  );
}

'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { DeleteAccountState } from '@/modules/auth/account-state';
import { deleteAccount } from '@/modules/auth/delete-account-actions';

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<
    DeleteAccountState | undefined,
    FormData
  >(deleteAccount, undefined);
  const passwordError = state?.fieldErrors?.password;
  const confirmationError = state?.fieldErrors?.confirmation;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="delete-password"
          className="text-[13px] font-medium text-ink-soft"
        >
          Contraseña actual
        </label>
        <Input
          id="delete-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? 'delete-password-error' : undefined}
        />
        {passwordError ? (
          <p id="delete-password-error" role="alert" className="text-[12px] text-danger">
            {passwordError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="delete-confirmation"
          className="text-[13px] font-medium text-ink-soft"
        >
          Escribe <strong className="font-semibold text-ink">ELIMINAR</strong> para confirmar
        </label>
        <Input
          id="delete-confirmation"
          name="confirmation"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          required
          aria-invalid={confirmationError ? true : undefined}
          aria-describedby={confirmationError ? 'delete-confirmation-error' : undefined}
        />
        {confirmationError ? (
          <p
            id="delete-confirmation-error"
            role="alert"
            className="text-[12px] text-danger"
          >
            {confirmationError}
          </p>
        ) : null}
      </div>

      <div>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? 'Eliminando…' : 'Eliminar mi cuenta definitivamente'}
        </Button>
      </div>
    </form>
  );
}

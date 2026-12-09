'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PasswordState } from '@/modules/auth/change-password';
import { MIN_PASSWORD_LENGTH } from '@/modules/auth/policy';

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-xs text-danger">
      {message}
    </p>
  );
}

export function PasswordForm({
  action,
}: {
  action: (state: PasswordState | undefined, formData: FormData) => Promise<PasswordState>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  const describedBy = (field: keyof NonNullable<PasswordState['fieldErrors']>) =>
    state?.fieldErrors?.[field] ? `${field}-error` : undefined;

  return (
    <form action={formAction} className="flex max-w-md flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="currentPassword" className="text-sm font-medium">
          Contraseña actual
        </label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state?.fieldErrors?.currentPassword ? true : undefined}
          aria-describedby={describedBy('currentPassword')}
        />
        <FieldError id="currentPassword-error" message={state?.fieldErrors?.currentPassword} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="newPassword" className="text-sm font-medium">
          Contraseña nueva
        </label>
        <Input
          id="newPassword"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={state?.fieldErrors?.newPassword ? true : undefined}
          aria-describedby={describedBy('newPassword')}
        />
        <p className="text-xs text-muted">Mínimo {MIN_PASSWORD_LENGTH} caracteres.</p>
        <FieldError id="newPassword-error" message={state?.fieldErrors?.newPassword} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Repetir contraseña nueva
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={state?.fieldErrors?.confirmPassword ? true : undefined}
          aria-describedby={describedBy('confirmPassword')}
        />
        <FieldError id="confirmPassword-error" message={state?.fieldErrors?.confirmPassword} />
      </div>

      <Button type="submit" disabled={pending} className="mt-1 self-start">
        {pending ? 'Guardando…' : 'Cambiar contraseña'}
      </Button>
    </form>
  );
}

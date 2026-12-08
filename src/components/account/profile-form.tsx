'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { ProfileActionState } from '@/modules/auth/account-state';
import { updateProfile } from '@/modules/auth/account-actions';

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="text-[12px] text-danger">
      {message}
    </p>
  );
}

export function ProfileForm({
  displayName,
  bio,
}: {
  displayName: string;
  bio?: string;
}) {
  const [state, action, pending] = useActionState<ProfileActionState | undefined, FormData>(
    updateProfile,
    undefined,
  );

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.ok ? <Alert tone="success">Perfil actualizado.</Alert> : null}
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="account-name" className="text-[13px] font-medium text-ink-soft">
          Nombre visible
        </label>
        <Input
          id="account-name"
          name="displayName"
          type="text"
          autoComplete="name"
          defaultValue={displayName}
          required
          minLength={2}
          maxLength={40}
          aria-invalid={state?.fieldErrors?.displayName ? true : undefined}
        />
        <p className="text-[12px] text-muted">Así aparecerás en tus comentarios.</p>
        <FieldError message={state?.fieldErrors?.displayName} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="account-bio" className="text-[13px] font-medium text-ink-soft">
          Biografía
        </label>
        <Textarea
          id="account-bio"
          name="bio"
          rows={3}
          maxLength={280}
          defaultValue={bio ?? ''}
          placeholder="Una línea sobre ti. Opcional."
          aria-invalid={state?.fieldErrors?.bio ? true : undefined}
        />
        <p className="text-[12px] text-muted">Máximo 280 caracteres.</p>
        <FieldError message={state?.fieldErrors?.bio} />
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar perfil'}
        </Button>
      </div>
    </form>
  );
}

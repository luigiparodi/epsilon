'use client';

import { useActionState, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MIN_PASSWORD_LENGTH } from '@/modules/auth/policy';
import { register, type RegisterState } from './actions';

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

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  // React reinicia los campos del formulario al terminar la acción; estos dos se
  // controlan para que un error de validación no borre lo que la persona escribió.
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');

  const invalid = (field: keyof NonNullable<RegisterState['fieldErrors']>) =>
    state?.fieldErrors?.[field] ? true : undefined;

  const describedBy = (field: keyof NonNullable<RegisterState['fieldErrors']>) =>
    state?.fieldErrors?.[field] ? `${field}-error` : undefined;

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="displayName" className="text-sm font-medium">
          Nombre
        </label>
        <Input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="name"
          required
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          aria-invalid={invalid('displayName')}
          aria-describedby={describedBy('displayName')}
        />
        <FieldError id="displayName-error" message={state?.fieldErrors?.displayName} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          Correo
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={invalid('email')}
          aria-describedby={describedBy('email')}
        />
        <p className="text-xs text-muted">Sin dominios temporales ni de prueba.</p>
        <FieldError id="email-error" message={state?.fieldErrors?.email} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={invalid('password')}
          aria-describedby={describedBy('password')}
        />
        <p className="text-xs text-muted">Mínimo {MIN_PASSWORD_LENGTH} caracteres.</p>
        <FieldError id="password-error" message={state?.fieldErrors?.password} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Repetir contraseña
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={invalid('confirmPassword')}
          aria-describedby={describedBy('confirmPassword')}
        />
        <FieldError id="confirmPassword-error" message={state?.fieldErrors?.confirmPassword} />
      </div>

      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? 'Creando cuenta…' : 'Crear cuenta'}
      </Button>
    </form>
  );
}

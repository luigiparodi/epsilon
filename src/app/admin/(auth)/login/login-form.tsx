'use client';

import { useActionState, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { login } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  // React reinicia el formulario al terminar la acción; el correo se controla
  // para que un error no obligue a escribirlo de nuevo.
  const [email, setEmail] = useState('');

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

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
          aria-invalid={state?.fieldErrors?.email ? true : undefined}
          aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
        />
        {state?.fieldErrors?.email ? (
          <p id="email-error" className="text-xs text-danger">
            {state.fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state?.fieldErrors?.password ? true : undefined}
          aria-describedby={state?.fieldErrors?.password ? 'password-error' : undefined}
        />
        {state?.fieldErrors?.password ? (
          <p id="password-error" className="text-xs text-danger">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  );
}

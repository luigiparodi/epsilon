'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { SecurityActionState } from '@/modules/auth/account-state';
import {
  revokeAllSessionsAction,
  revokeOtherSessionsAction,
} from '@/modules/auth/security-actions';

export function SecurityActions({ hasOtherSessions }: { hasOtherSessions: boolean }) {
  const [state, action, pending] = useActionState<
    SecurityActionState | undefined,
    FormData
  >(revokeOtherSessionsAction, undefined);
  const [allState, allAction, allPending] = useActionState<
    SecurityActionState | undefined,
    FormData
  >(revokeAllSessionsAction, undefined);

  return (
    <div className="flex flex-col gap-4">
      {state?.ok ? <Alert tone="success">{state.message}</Alert> : null}
      {state?.error ? <Alert>{state.error}</Alert> : null}
      {allState?.error ? <Alert>{allState.error}</Alert> : null}

      <div className="flex flex-wrap gap-3">
        <form action={action}>
          <Button type="submit" variant="secondary" disabled={pending || !hasOtherSessions}>
            {pending ? 'Cerrando…' : 'Cerrar las demás sesiones'}
          </Button>
        </form>
        <form action={allAction}>
          <Button type="submit" variant="danger" disabled={allPending}>
            {allPending ? 'Cerrando…' : 'Cerrar todas las sesiones'}
          </Button>
        </form>
      </div>

      <p className="text-[12px] leading-relaxed text-muted">
        «Cerrar todas» también cierra esta sesión y te devuelve al acceso. Necesitarás tu
        contraseña para entrar de nuevo.
      </p>
    </div>
  );
}

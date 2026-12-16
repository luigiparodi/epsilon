'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/format';
import type { PreviewLinkState, PreviewTokenSummary } from '@/modules/content/preview';

type CreateAction = (
  state: PreviewLinkState | undefined,
  formData: FormData,
) => Promise<PreviewLinkState>;

type RevokeAction = (formData: FormData) => Promise<void>;

export function PreviewLinksPanel({
  tokens,
  timeZone,
  createAction,
  revokeAction,
}: {
  tokens: PreviewTokenSummary[];
  timeZone: string;
  createAction: CreateAction;
  revokeAction: RevokeAction;
}) {
  const [state, formAction, pending] = useActionState(createAction, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <section className="mt-12 border-t border-line pt-10">
      <p className="text-[13px] font-medium text-accent">Vista previa</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight">Enlaces privados</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
        Comparte un borrador sin publicarlo. El enlace no se indexa, no muestra comentarios y
        caduca a los 7 días. El token solo se muestra al crearlo: si lo pierdes, revócalo y crea
        otro.
      </p>

      <form action={formAction} className="mt-5">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Creando…' : 'Crear enlace de vista previa'}
        </Button>
      </form>

      {state?.ok ? (
        <div className="mt-5 rounded-card border border-line bg-surface-raised p-4">
          <label htmlFor="preview-url" className="text-xs font-medium text-muted">
            Enlace de vista previa (se muestra una sola vez)
          </label>
          <Input
            id="preview-url"
            readOnly
            value={state.url}
            className="mt-1.5 font-mono text-[13px]"
            onFocus={(event) => event.currentTarget.select()}
          />
          <p className="mt-2 text-xs text-muted">
            Caduca el {formatDate(new Date(state.expiresAt), timeZone)}.
          </p>
        </div>
      ) : state && !state.ok ? (
        <div className="mt-5">
          <Alert>{state.error}</Alert>
        </div>
      ) : null}

      {tokens.length > 0 ? (
        <div className="mt-7">
          <p className="text-xs font-medium tracking-[0.12em] text-muted uppercase">
            Enlaces vigentes
          </p>
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface-raised">
            {tokens.map((token) => (
              <li
                key={token.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="text-[13px] text-muted">
                  Creado el {formatDate(token.createdAt, timeZone)} · caduca el{' '}
                  {formatDate(token.expiresAt, timeZone)}
                </div>
                <form action={revokeAction}>
                  <input type="hidden" name="tokenId" value={token.id} />
                  <Button type="submit" variant="danger" size="sm">
                    Revocar
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

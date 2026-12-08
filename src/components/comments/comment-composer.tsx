'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId, useRef } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cx } from '@/lib/cx';
import type { CommentActionState } from '@/modules/comments/action-state';
import { submitComment } from '@/modules/comments/actions';
import { COMMENT_MAX_LENGTH } from '@/modules/comments/comment';
import { TurnstileWidget } from './turnstile-widget';

export interface CommentComposerProps {
  postId: string;
  parentId?: string;
  turnstileSiteKey?: string;
  compact?: boolean;
  onPosted?: () => void;
  autoFocus?: boolean;
}

export function CommentComposer({
  postId,
  parentId,
  turnstileSiteKey,
  compact = false,
  onPosted,
  autoFocus = false,
}: CommentComposerProps) {
  const router = useRouter();
  const fieldId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<CommentActionState | undefined, FormData>(
    submitComment,
    undefined,
  );

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    formRef.current?.reset();
    onPosted?.();
    router.refresh();
  }, [state, onPosted, router]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <input type="hidden" name="postId" value={postId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${fieldId}-website`}>No completar</label>
        <input
          id={`${fieldId}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${fieldId}-body`}
          className={cx('font-medium text-ink-soft', compact ? 'text-[12px]' : 'text-[13px]')}
        >
          {parentId ? 'Tu respuesta' : 'Tu comentario'}
        </label>
        <Textarea
          id={`${fieldId}-body`}
          name="body"
          rows={compact ? 3 : 4}
          maxLength={COMMENT_MAX_LENGTH}
          required
          autoFocus={autoFocus}
          placeholder={
            parentId
              ? 'Responde a este comentario…'
              : 'Comparte una idea, una pregunta o una corrección…'
          }
          aria-invalid={state?.fieldError ? true : undefined}
          aria-describedby={state?.fieldError ? `${fieldId}-error` : `${fieldId}-counter`}
          className={compact ? 'text-[14px]' : undefined}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            id={`${fieldId}-counter`}
            className="text-[12px] text-muted tabular-nums"
          >
            Máximo {COMMENT_MAX_LENGTH.toLocaleString('es-AR')} caracteres
          </p>
          {state?.fieldError ? (
            <p id={`${fieldId}-error`} role="alert" className="text-[12px] text-danger">
              {state.fieldError}
            </p>
          ) : null}
        </div>
      </div>

      {turnstileSiteKey ? <TurnstileWidget siteKey={turnstileSiteKey} /> : null}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" size={compact ? 'sm' : 'md'} disabled={pending}>
          {pending
            ? 'Publicando…'
            : parentId
              ? 'Responder'
              : 'Publicar comentario'}
        </Button>
      </div>
    </form>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { CommentActionState } from '@/modules/comments/action-state';
import { deleteComment, updateComment } from '@/modules/comments/actions';
import { COMMENT_MAX_LENGTH } from '@/modules/comments/comment';

const LINK_BUTTON =
  'text-[12px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-50';

export function CommentActions({ commentId, body }: { commentId: string; body: string }) {
  const router = useRouter();
  const fieldId = useId();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [updateState, updateAction, updating] = useActionState<
    CommentActionState | undefined,
    FormData
  >(async (previous, formData) => {
    const result = await updateComment(previous, formData);

    if (result.ok) {
      setEditing(false);
      router.refresh();
    }

    return result;
  }, undefined);
  const [deleteState, deleteAction, deleting] = useActionState<
    CommentActionState | undefined,
    FormData
  >(async (previous, formData) => {
    const result = await deleteComment(previous, formData);

    if (result.ok) {
      setConfirmingDelete(false);
      router.refresh();
    }

    return result;
  }, undefined);

  return (
    <div className="mt-3">
      {editing ? (
        <form action={updateAction} className="flex flex-col gap-2" noValidate>
          <input type="hidden" name="commentId" value={commentId} />
          <label htmlFor={`${fieldId}-edit`} className="text-[12px] font-medium text-ink-soft">
            Editar comentario
          </label>
          <Textarea
            id={`${fieldId}-edit`}
            name="body"
            rows={3}
            maxLength={COMMENT_MAX_LENGTH}
            defaultValue={body}
            required
            className="text-[14px]"
            aria-invalid={updateState?.fieldError ? true : undefined}
          />
          {updateState?.error ? <Alert>{updateState.error}</Alert> : null}
          {updateState?.ok ? <Alert tone="success">Comentario actualizado.</Alert> : null}
          {updateState?.fieldError ? (
            <p role="alert" className="text-[12px] text-danger">
              {updateState.fieldError}
            </p>
          ) : null}
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={updating}>
              {updating ? 'Guardando…' : 'Guardar'}
            </Button>
            <button
              type="button"
              className={LINK_BUTTON}
              onClick={() => setEditing(false)}
              disabled={updating}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={LINK_BUTTON} onClick={() => setEditing(true)}>
            Editar
          </button>
          <button
            type="button"
            className={`${LINK_BUTTON} hover:text-danger`}
            onClick={() => setConfirmingDelete(true)}
          >
            Eliminar
          </button>
        </div>
      )}

      {confirmingDelete ? (
        <form
          action={deleteAction}
          className="mt-3 rounded-field border border-danger/15 bg-danger-soft/60 p-3"
        >
          <input type="hidden" name="commentId" value={commentId} />
          <p className="text-[12px] leading-relaxed text-danger">
            El comentario quedará como «Comentario eliminado» para no romper las respuestas.
          </p>
          {deleteState?.error ? (
            <div className="mt-2">
              <Alert>{deleteState.error}</Alert>
            </div>
          ) : null}
          <div className="mt-3 flex items-center gap-3">
            <Button type="submit" size="sm" variant="danger" disabled={deleting}>
              {deleting ? 'Eliminando…' : 'Sí, eliminar'}
            </Button>
            <button
              type="button"
              className={LINK_BUTTON}
              onClick={() => setConfirmingDelete(false)}
              disabled={deleting}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

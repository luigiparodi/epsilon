'use client';

import { useState } from 'react';
import { CommentComposer } from './comment-composer';

export function ReplyToggle({
  postId,
  parentId,
  turnstileSiteKey,
}: {
  postId: string;
  parentId: string;
  turnstileSiteKey?: string;
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 text-[12px] font-medium text-accent transition-colors hover:text-accent-strong"
      >
        Responder
      </button>
    );
  }

  return (
    <div className="mt-4 rounded-card bg-surface/80 p-4 ring-1 ring-black/[0.04]">
      <CommentComposer
        postId={postId}
        parentId={parentId}
        turnstileSiteKey={turnstileSiteKey}
        compact
        autoFocus
        onPosted={() => setOpen(false)}
      />
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="mt-3 text-[12px] text-muted transition-colors hover:text-ink"
      >
        Cancelar respuesta
      </button>
    </div>
  );
}

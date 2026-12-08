import { formatDateTime } from '@/lib/format';
import type { PublicComment } from '@/modules/comments/repository';
import { CommentInteractions } from './comment-interactions';
import type { CommentViewer } from './types';

function Avatar({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || 'M';

  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent"
    >
      {initial}
    </span>
  );
}

interface CommentItemProps {
  comment: PublicComment;
  replies?: PublicComment[];
  postId: string;
  viewer: CommentViewer | null;
  timeZone: string;
  turnstileSiteKey?: string;
  isReply?: boolean;
}

export function CommentItem({
  comment,
  replies = [],
  postId,
  viewer,
  timeZone,
  turnstileSiteKey,
  isReply = false,
}: CommentItemProps) {
  const deleted = comment.status === 'deleted';
  const isOwn = viewer?.id === comment.author.id;

  return (
    <article
      id={`comment-${comment.id}`}
      className={
        isReply
          ? 'scroll-mt-24'
          : 'scroll-mt-24 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6'
      }
    >
      <div className="flex items-start gap-3">
        <Avatar name={comment.author.displayName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="text-[14px] font-semibold text-ink">{comment.author.displayName}</p>
            <p className="text-[12px] text-muted">
              <time dateTime={comment.createdAt.toISOString()}>
                {formatDateTime(comment.createdAt, timeZone)}
              </time>
              {comment.editedAt ? <span> · editado</span> : null}
            </p>
          </div>

          {deleted ? (
            <p className="mt-2 text-[14px] leading-relaxed text-muted italic">
              Comentario eliminado.
            </p>
          ) : (
            <p className="mt-2 text-[14px] leading-relaxed break-words whitespace-pre-line text-ink-soft">
              {comment.body}
            </p>
          )}

          {!deleted && isOwn ? (
            <CommentInteractions mode="own" commentId={comment.id} body={comment.body} />
          ) : null}

          {!deleted && !isReply && viewer?.verified ? (
            <CommentInteractions
              mode="reply"
              postId={postId}
              parentId={comment.id}
              turnstileSiteKey={turnstileSiteKey}
            />
          ) : null}
        </div>
      </div>

      {replies.length > 0 ? (
        <ol
          aria-label={`Respuestas a ${comment.author.displayName}`}
          className="mt-4 space-y-4 border-l border-line pl-4 sm:ml-11 sm:pl-5"
        >
          {replies.map((reply) => (
            <li key={reply.id}>
              <CommentItem
                comment={reply}
                postId={postId}
                viewer={viewer}
                timeZone={timeZone}
                turnstileSiteKey={turnstileSiteKey}
                isReply
              />
            </li>
          ))}
        </ol>
      ) : null}
    </article>
  );
}

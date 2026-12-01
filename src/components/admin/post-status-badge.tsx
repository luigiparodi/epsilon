import type { PostStatus } from '@/db/collections';
import { cx } from '@/lib/cx';
import { POST_STATUS_LABELS } from '@/modules/content/labels';

const STATUS_CLASSES: Record<PostStatus, string> = {
  published: 'border-accent/25 bg-accent-soft text-accent-strong',
  scheduled: 'border-line-strong bg-surface text-ink-soft',
  draft: 'border-line bg-surface text-muted',
  archived: 'border-line bg-surface text-muted',
};

export function PostStatusBadge({ status }: { status: PostStatus }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem] tracking-widest uppercase',
        STATUS_CLASSES[status],
      )}
    >
      {POST_STATUS_LABELS[status]}
    </span>
  );
}

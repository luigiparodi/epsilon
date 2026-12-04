import type { PostStatus } from '@/db/collections';
import { cx } from '@/lib/cx';
import { POST_STATUS_LABELS } from '@/modules/content/labels';

const STATUS_CLASSES: Record<PostStatus, string> = {
  published: 'bg-accent-soft text-accent',
  scheduled: 'bg-warning-soft text-warning',
  draft: 'bg-line/40 text-muted',
  archived: 'bg-line/40 text-muted',
};

export function PostStatusBadge({ status }: { status: PostStatus }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium',
        STATUS_CLASSES[status],
      )}
    >
      {POST_STATUS_LABELS[status]}
    </span>
  );
}

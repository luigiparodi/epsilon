import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cx(
        'w-full resize-y rounded-sm border border-line bg-surface-raised px-3.5 py-2.5 text-sm text-ink transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/15 focus-visible:outline-none aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger/15',
        className,
      )}
      {...props}
    />
  );
}

import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cx(
        'w-full rounded-sm border border-line bg-surface-raised px-3.5 py-2.5 text-sm text-ink transition-[border-color,box-shadow] hover:border-line-strong focus:border-accent focus:ring-2 focus:ring-accent/15 focus-visible:outline-none aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger/15',
        className,
      )}
      {...props}
    />
  );
}

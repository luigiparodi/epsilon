import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cx(
        'w-full rounded-sm border border-line bg-surface-raised px-3.5 py-2.5 text-sm text-ink transition-colors placeholder:text-muted/70 hover:border-line-strong focus:border-accent aria-[invalid=true]:border-danger',
        className,
      )}
      {...props}
    />
  );
}

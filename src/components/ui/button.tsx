import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export function Button({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-sm bg-ink px-5 text-sm font-medium text-surface transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}

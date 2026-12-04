import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

const FIELD =
  'w-full resize-y rounded-field border border-line bg-surface-raised px-4 py-3 text-[15px] text-ink shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-line-strong focus:border-accent focus:ring-4 focus:ring-accent/15 focus-visible:outline-none aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger/15';

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cx(FIELD, className)} {...props} />;
}

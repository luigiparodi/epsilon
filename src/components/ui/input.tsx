import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

const FIELD =
  'w-full rounded-field border border-line bg-surface-raised px-4 py-2.5 text-[15px] text-ink shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,box-shadow,background-color] placeholder:text-muted/70 hover:border-line-strong focus:border-accent focus:ring-4 focus:ring-accent/15 focus-visible:outline-none aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger/15';

/** Variante para el modal de vidrio: el campo también deja pasar el fondo. */
const GLASS_FIELD =
  'rounded-[14px] border-black/[0.10] bg-white/60 shadow-[inset_0_1px_0_rgb(255_255_255/0.7)] backdrop-blur-md hover:border-black/[0.16] focus:border-accent focus:bg-white/85';

export function Input({
  className,
  variant = 'default',
  ...props
}: ComponentProps<'input'> & { variant?: 'default' | 'glass' }) {
  return (
    <input
      className={cx(FIELD, variant === 'glass' && GLASS_FIELD, className)}
      {...props}
    />
  );
}

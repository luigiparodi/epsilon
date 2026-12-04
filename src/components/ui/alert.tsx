import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

type Tone = 'danger' | 'success';

const TONES: Record<Tone, string> = {
  danger: 'border-danger/15 bg-danger-soft text-danger',
  success: 'border-success/15 bg-success-soft text-success',
};

export function Alert({ children, tone = 'danger' }: { children: ReactNode; tone?: Tone }) {
  return (
    <p
      role="alert"
      className={cx(
        'rounded-field border px-4 py-3 text-sm leading-relaxed',
        TONES[tone],
      )}
    >
      {children}
    </p>
  );
}

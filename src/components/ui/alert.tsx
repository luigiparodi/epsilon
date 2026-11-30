import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

type Tone = 'danger' | 'success';

const TONES: Record<Tone, string> = {
  danger: 'border-danger/25 bg-danger-soft text-danger',
  success: 'border-accent/25 bg-accent-soft text-accent-strong',
};

export function Alert({ children, tone = 'danger' }: { children: ReactNode; tone?: Tone }) {
  return (
    <p role="alert" className={cx('rounded-sm border px-3.5 py-2.5 text-sm', TONES[tone])}>
      {children}
    </p>
  );
}

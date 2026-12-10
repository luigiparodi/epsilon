import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export type StatTone = 'accent' | 'success' | 'warning' | 'neutral';

const DOTS: Record<StatTone, string> = {
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  neutral: 'bg-line-strong',
};

const CARD =
  'group flex h-full flex-col justify-between rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/5 transition-[box-shadow,transform] duration-200';

function StatBody({
  label,
  value,
  hint,
  tone,
  action,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone: StatTone;
  action?: ReactNode;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[13px] font-medium text-muted">
          <span aria-hidden className={cx('h-1.5 w-1.5 rounded-full', DOTS[tone])} />
          {label}
        </span>
        {action}
      </div>
      <div className="mt-3">
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
        {hint ? <p className="mt-1 text-[12px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
    </>
  );
}

export function AdminStatCard({
  label,
  value,
  hint,
  tone = 'neutral',
  href,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: StatTone;
  href?: string;
}) {
  if (href) {
    return (
      <Link href={href} className={cx(CARD, 'hover:-translate-y-0.5 hover:shadow-float')}>
        <StatBody
          label={label}
          value={value}
          hint={hint}
          tone={tone}
          action={
            <span
              aria-hidden
              className="text-[13px] text-line-strong transition-colors group-hover:text-accent"
            >
              →
            </span>
          }
        />
      </Link>
    );
  }

  return (
    <div className={CARD}>
      <StatBody label={label} value={value} hint={hint} tone={tone} />
    </div>
  );
}

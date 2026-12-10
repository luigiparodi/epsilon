import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

/**
 * Tarjeta de sección del panel: mismo radio y sombra que el resto de tarjetas,
 * con una cabecera opcional separada por una línea muy fina.
 */
export function AdminSection({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const hasHeader = Boolean(title || description || action);

  return (
    <section
      className={cx(
        'overflow-hidden rounded-card bg-surface-raised shadow-card ring-1 ring-black/5',
        className,
      )}
    >
      {hasHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-b border-line/70 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={cx('p-5 sm:p-6', contentClassName)}>{children}</div>
    </section>
  );
}

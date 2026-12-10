import type { ReactNode } from 'react';

/**
 * Cabecera compartida por todas las rutas del panel. Mantiene el mismo ritmo
 * tipográfico y deja las acciones alineadas a la derecha, también en móvil.
 */
export function AdminPageHeader({
  eyebrow = 'Panel editorial',
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-8">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-accent">{eyebrow}</p>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

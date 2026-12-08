import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Container } from '@/components/container';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { requireAdmin } from '@/modules/auth/guard';

export const metadata: Metadata = {
  title: 'Panel',
  robots: { index: false, follow: false },
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ cambiada?: string }>;
}) {
  const { account } = await requireAdmin();
  const params = await searchParams;
  const { posts, comments } = getCollections(await getDb());

  const [published, scheduled, drafts, archived, pendingComments] = await Promise.all([
    posts.countDocuments({ status: 'published' }),
    posts.countDocuments({ status: 'scheduled' }),
    posts.countDocuments({ status: 'draft' }),
    posts.countDocuments({ status: 'archived' }),
    comments.countDocuments({ status: 'visible' }),
  ]);

  const counts = [
    { label: 'Publicadas', value: published },
    { label: 'Programadas', value: scheduled },
    { label: 'Borradores', value: drafts },
    { label: 'Archivadas', value: archived },
  ];

  const firstName = account.displayName.split(' ')[0] ?? account.displayName;

  return (
    <main id="main">
      <Container className="max-w-5xl py-14">
        <p className="text-[13px] font-medium text-accent">Panel</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Hola, {firstName}.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
          Este es el punto de partida del área editorial.
        </p>

        {params.cambiada === '1' ? (
          <div className="mt-6 max-w-xl">
            <Alert tone="success">Contraseña actualizada.</Alert>
          </div>
        ) : null}

        <dl className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {counts.map((count) => (
            <div
              key={count.label}
              className="rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5"
            >
              <dt className="text-[13px] font-medium text-muted">{count.label}</dt>
              <dd className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">
                {count.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href="/admin/posts/new" className={buttonStyles({ size: 'md' })}>
            Nueva entrada
          </Link>
          <Link
            href="/admin/posts"
            className={buttonStyles({ variant: 'ghost', size: 'md' })}
          >
            Gestionar entradas
            <span aria-hidden>→</span>
          </Link>
          <Link
            href="/admin/comments"
            className={buttonStyles({ variant: 'ghost', size: 'md' })}
          >
            Moderar comentarios
            {pendingComments > 0 ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] text-accent tabular-nums">
                {pendingComments}
              </span>
            ) : null}
          </Link>
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            Revisa el estado del contenido y abre cualquier entrada para editar sus metadatos.
          </p>
        </div>
      </Container>
    </main>
  );
}

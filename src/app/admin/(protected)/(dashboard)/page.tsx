import type { Metadata } from 'next';
import Link from 'next/link';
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
  const { posts } = getCollections(await getDb());

  const [published, scheduled, drafts, archived] = await Promise.all([
    posts.countDocuments({ status: 'published' }),
    posts.countDocuments({ status: 'scheduled' }),
    posts.countDocuments({ status: 'draft' }),
    posts.countDocuments({ status: 'archived' }),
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
      <Container className="max-w-4xl py-12">
        <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
        <p className="text-xs tracking-[0.25em] text-accent uppercase">Panel</p>
        <h1 className="mt-3 text-3xl tracking-tight">Hola, {firstName}.</h1>
        <p className="mt-2 text-sm text-muted">
          Este es el punto de partida del área editorial.
        </p>

        {params.cambiada === '1' ? (
          <div className="mt-6">
            <Alert tone="success">Contraseña actualizada.</Alert>
          </div>
        ) : null}

        <dl className="mt-10 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {counts.map((count) => (
            <div key={count.label} className="bg-surface-raised p-6">
              <dt className="text-xs tracking-widest text-muted uppercase">
                {count.label}
              </dt>
              <dd className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{count.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href="/admin/posts/new"
            className="inline-flex h-10 items-center rounded-sm bg-ink px-4 text-xs font-medium tracking-widest text-surface uppercase transition-colors hover:bg-accent-strong"
          >
            Nueva entrada
          </Link>
          <Link
            href="/admin/posts"
            className="inline-flex items-center gap-2 text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
          >
            Gestionar entradas
            <span aria-hidden>→</span>
          </Link>
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            Revisa el estado del contenido y abre cualquier entrada para editar sus metadatos.
          </p>
        </div>
      </Container>
    </main>
  );
}

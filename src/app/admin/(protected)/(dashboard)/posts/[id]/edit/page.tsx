import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostStatusBadge } from '@/components/admin/post-status-badge';
import { Container } from '@/components/container';
import { getDb } from '@/db/client';
import { formatDate } from '@/lib/format';
import { getEnv } from '@/lib/env';
import { findAdminPostById } from '@/modules/content/admin';
import { POST_TYPE_LABELS } from '@/modules/content/labels';

export const metadata: Metadata = {
  title: 'Entrada',
  robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ id: string }> };

export default async function EditPostPage({ params }: PageProps) {
  const { id } = await params;
  const post = await findAdminPostById(await getDb(), id);

  if (!post) {
    notFound();
  }

  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-4xl py-12">
        <Link
          href="/admin/posts"
          className="font-mono text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
        >
          ← Volver a entradas
        </Link>

        <header className="mt-6 border-b border-line pb-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
            <PostStatusBadge status={post.status} />
            <span className="font-mono tracking-widest text-accent uppercase">
              {POST_TYPE_LABELS[post.postType]}
            </span>
            <span>Actualizada {formatDate(post.updatedAt, SITE_TIMEZONE)}</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl tracking-tight text-balance">{post.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{post.excerpt}</p>
        </header>

        <dl className="mt-8 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
          <div className="bg-surface-raised p-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Slug</dt>
            <dd className="mt-1 font-mono text-sm">/blog/{post.slug}</dd>
          </div>
          <div className="bg-surface-raised p-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Creada</dt>
            <dd className="mt-1 text-sm">{formatDate(post.createdAt, SITE_TIMEZONE)}</dd>
          </div>
          <div className="bg-surface-raised p-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">
              Versión de contenido
            </dt>
            <dd className="mt-1 text-sm">v{post.contentSchemaVersion}</dd>
          </div>
          <div className="bg-surface-raised p-4">
            <dt className="font-mono text-xs tracking-widest text-muted uppercase">Bloques</dt>
            <dd className="mt-1 text-sm">{post.content.length}</dd>
          </div>
        </dl>

        <p className="mt-8 border-l-2 border-accent pl-4 text-sm leading-relaxed text-muted">
          Esta es una vista de solo lectura. El formulario de metadatos y el editor de bloques se
          habilitan en la siguiente tarea.
        </p>

        <details className="mt-8 rounded-sm border border-line bg-surface-raised">
          <summary className="cursor-pointer px-4 py-3 font-mono text-xs tracking-widest text-accent uppercase">
            Ver JSON de bloques
          </summary>
          <pre className="overflow-x-auto border-t border-line p-4 font-mono text-xs leading-relaxed">
            {JSON.stringify(post.content, null, 2)}
          </pre>
        </details>
      </Container>
    </main>
  );
}

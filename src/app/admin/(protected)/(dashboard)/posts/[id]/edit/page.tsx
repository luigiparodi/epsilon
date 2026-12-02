import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostMetadataForm } from '@/components/admin/post-metadata-form';
import { PostStatusBadge } from '@/components/admin/post-status-badge';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { getDb } from '@/db/client';
import { formatDate } from '@/lib/format';
import { getEnv } from '@/lib/env';
import { findAdminPostById } from '@/modules/content/admin';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import { updatePostMetadataAction } from '../../actions';

export const metadata: Metadata = {
  title: 'Editar entrada',
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; guardada?: string }>;
};

export default async function EditPostPage({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const post = await findAdminPostById(await getDb(), id);

  if (!post) {
    notFound();
  }

  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-3xl py-12">
        <Link
          href="/admin/posts"
          className="text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
        >
          ← Volver a entradas
        </Link>

        <header className="mt-6 border-b border-line pb-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
            <PostStatusBadge status={post.status} />
            <span className="tracking-widest text-accent uppercase">
              {POST_TYPE_LABELS[post.postType]}
            </span>
            <span>Actualizada {formatDate(post.updatedAt, SITE_TIMEZONE)}</span>
          </div>
          <h1 className="mt-3 text-3xl tracking-tight">Editar entrada</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Ajusta los metadatos. El slug identifica la URL pública de la entrada.
          </p>
        </header>

        {query.creada === '1' ? (
          <div className="mt-6">
            <Alert tone="success">Entrada creada como borrador.</Alert>
          </div>
        ) : null}

        {query.guardada === '1' ? (
          <div className="mt-6">
            <Alert tone="success">Metadatos guardados.</Alert>
          </div>
        ) : null}

        <div className="mt-8">
          <PostMetadataForm
            mode="edit"
            initial={{
              title: post.title,
              excerpt: post.excerpt,
              postType: post.postType,
              slug: post.slug,
            }}
            action={updatePostMetadataAction.bind(null, post.id)}
          />
        </div>

        <dl className="mt-10 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3">
          <div className="bg-surface-raised p-4">
            <dt className="text-xs tracking-widest text-muted uppercase">Creada</dt>
            <dd className="mt-1 text-sm">{formatDate(post.createdAt, SITE_TIMEZONE)}</dd>
          </div>
          <div className="bg-surface-raised p-4">
            <dt className="text-xs tracking-widest text-muted uppercase">
              Versión de contenido
            </dt>
            <dd className="mt-1 text-sm">v{post.contentSchemaVersion}</dd>
          </div>
          <div className="bg-surface-raised p-4">
            <dt className="text-xs tracking-widest text-muted uppercase">Bloques</dt>
            <dd className="mt-1 text-sm">{post.content.length}</dd>
          </div>
        </dl>

        <p className="mt-8 border-l-2 border-accent pl-4 text-sm leading-relaxed text-muted">
          Los bloques de contenido todavía no se editan desde aquí. La siguiente tarea habilita el
          editor de bloques.
        </p>

        <details className="mt-8 rounded-sm border border-line bg-surface-raised">
          <summary className="cursor-pointer px-4 py-3 text-xs tracking-widest text-accent uppercase">
            Ver JSON de bloques
          </summary>
          <pre className="overflow-x-auto border-t border-line p-4 font-code text-xs leading-relaxed">
            {JSON.stringify(post.content, null, 2)}
          </pre>
        </details>
      </Container>
    </main>
  );
}

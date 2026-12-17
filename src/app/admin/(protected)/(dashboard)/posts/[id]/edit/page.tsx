import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ObjectId } from 'mongodb';
import { PostMetadataForm } from '@/components/admin/post-metadata-form';
import { PostPublicationPanel } from '@/components/admin/post-publication-panel';
import { FeaturedPostPanel } from '@/components/admin/featured-post-panel';
import { PostStatusBadge } from '@/components/admin/post-status-badge';
import { DeleteDraftPanel } from '@/components/admin/delete-draft-panel';
import { PostContentEditor } from '@/components/admin/content-editor/post-content-editor';
import { PreviewLinksPanel } from '@/components/admin/preview-links-panel';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { getDb } from '@/db/client';
import { formatDate } from '@/lib/format';
import { getEnv } from '@/lib/env';
import { findAdminPostById } from '@/modules/content/admin';
import { editableBlocksFromContent } from '@/modules/content/editor';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import { countRenderableBlocks } from '@/modules/content/publication';
import { listSeriesOptions, listTagSuggestions } from '@/modules/content/repository';
import {
  archivePostAction,
  createPreviewLinkAction,
  deleteDraftPostAction,
  publishPostAction,
  restorePostAction,
  revokePreviewLinkAction,
  schedulePostAction,
  setFeaturedPostAction,
  unpublishPostAction,
  updatePostContentAction,
  updatePostMetadataAction,
} from '../../actions';
import { listActivePreviewTokens } from '@/modules/content/preview';

export const metadata: Metadata = {
  title: 'Editar entrada',
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    creada?: string;
    guardada?: string;
    contenido?: string;
    estado?: string;
    portada?: string;
    preview?: string;
    error?: string;
  }>;
};

const PUBLICATION_MESSAGES: Record<string, string> = {
  publicada: 'Entrada publicada.',
  despublicada: 'Entrada despublicada y devuelta a borrador.',
  programada: 'Entrada programada.',
  archivada: 'Entrada archivada.',
  restaurada: 'Entrada restaurada como borrador.',
};

const FEATURED_MESSAGES: Record<string, string> = {
  destacada: 'Entrada destacada en la portada.',
  quitada: 'La entrada dejó de estar destacada.',
};

const PUBLICATION_ERRORS: Record<string, string> = {
  contenido: 'Agrega al menos un bloque de contenido antes de publicar o programar la entrada.',
  portada:
    'Agrega una portada en formato WebP antes de publicar o programar la entrada.',
  'caso-estudio':
    'Completa el rol, el año y al menos una tecnología del caso de estudio antes de publicar o programar.',
  fecha: 'Elige una fecha futura válida.',
  transicion: 'La entrada cambió de estado. Recarga la página e inténtalo de nuevo.',
  'no-existe': 'La entrada ya no existe.',
  estado:
    'Solo se pueden eliminar borradores. Despublica o restaura la entrada antes de intentarlo.',
  base: 'No pudimos cambiar el estado de la entrada. Intenta de nuevo en unos segundos.',
  'portada-visible':
    'Solo una entrada visible en el blog puede destacarse. Publica la entrada o espera a su fecha.',
  'portada-base':
    'No pudimos cambiar la nota destacada. Intenta de nuevo en unos segundos.',
  'preview-base':
    'No pudimos revocar el enlace de vista previa. Intenta de nuevo en unos segundos.',
};

export default async function EditPostPage({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const post = await findAdminPostById(db, id);

  if (!post) {
    notFound();
  }

  const [previewTokens, tagSuggestions, seriesOptions] = await Promise.all([
    listActivePreviewTokens(db, new ObjectId(post.id)),
    listTagSuggestions(db),
    listSeriesOptions(db),
  ]);
  const { SITE_TIMEZONE } = getEnv();
  const editable = editableBlocksFromContent(post.content, post.contentSchemaVersion);
  const publishableBlocks = countRenderableBlocks(post.content, post.contentSchemaVersion);
  const publicationSuccess = query.estado ? PUBLICATION_MESSAGES[query.estado] : undefined;
  const featuredSuccess = query.portada ? FEATURED_MESSAGES[query.portada] : undefined;
  const previewSuccess =
    query.preview === 'revocado' ? 'Enlace de vista previa revocado.' : undefined;
  const publicationError = query.error ? PUBLICATION_ERRORS[query.error] : undefined;

  return (
    <main id="main">
      <Container className="max-w-3xl py-14">
        <Link
          href="/admin/posts"
          className="text-sm font-medium text-accent transition-colors hover:underline"
        >
          ← Volver a entradas
        </Link>

        <header className="mt-6 pb-8">
          <p className="text-[13px] font-medium text-accent">Panel editorial</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-muted">
            <PostStatusBadge status={post.status} />
            {post.featured ? (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">
                En portada
              </span>
            ) : null}
            <span className="font-medium text-accent">
              {POST_TYPE_LABELS[post.postType]}
            </span>
            <span>Actualizada {formatDate(post.updatedAt, SITE_TIMEZONE)}</span>
          </div>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Editar entrada</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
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

        {query.contenido === '1' ? (
          <div className="mt-6">
            <Alert tone="success">Contenido guardado.</Alert>
          </div>
        ) : null}

        {publicationSuccess ? (
          <div className="mt-6">
            <Alert tone="success">{publicationSuccess}</Alert>
          </div>
        ) : null}

        {featuredSuccess ? (
          <div className="mt-6">
            <Alert tone="success">{featuredSuccess}</Alert>
          </div>
        ) : null}

        {previewSuccess ? (
          <div className="mt-6">
            <Alert tone="success">{previewSuccess}</Alert>
          </div>
        ) : null}

        {publicationError ? (
          <div className="mt-6">
            <Alert>{publicationError}</Alert>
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
              coverImage: post.coverImage ?? '',
              ...(post.caseStudy ? { caseStudy: post.caseStudy } : {}),
              tags: post.tags,
              ...(post.series ? { series: post.series } : {}),
            }}
            action={updatePostMetadataAction.bind(null, post.id)}
            tagSuggestions={tagSuggestions}
            seriesOptions={seriesOptions}
          />
        </div>

        <dl className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/5">
            <dt className="text-[12px] font-medium text-muted">Creada</dt>
            <dd className="mt-1 text-sm">{formatDate(post.createdAt, SITE_TIMEZONE)}</dd>
          </div>
          <div className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/5">
            <dt className="text-[12px] font-medium text-muted">Versión de contenido</dt>
            <dd className="mt-1 text-sm">v{post.contentSchemaVersion}</dd>
          </div>
          <div className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/5">
            <dt className="text-[12px] font-medium text-muted">Bloques</dt>
            <dd className="mt-1 text-sm tabular-nums">{post.content.length}</dd>
          </div>
        </dl>

        <section className="mt-12 border-t border-line pt-10">
          <p className="text-[13px] font-medium text-accent">Contenido</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Editor de bloques</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
            Edita cada bloque por separado. El texto admite negrita, cursiva, tachado, código y
            enlaces. Los cambios se guardan como bloques estructurados, nunca como HTML.
          </p>

          <div className="mt-6">
            {editable.ok ? (
              <PostContentEditor
                initialBlocks={editable.blocks}
                action={updatePostContentAction.bind(null, post.id)}
              />
            ) : (
              <Alert>
                {editable.message} No se mostrará el editor para no sobrescribir el contenido
                guardado.
              </Alert>
            )}
          </div>
        </section>

        <PostPublicationPanel
          status={post.status}
          slug={post.slug}
          publishedAt={post.publishedAt}
          blockCount={publishableBlocks}
          timeZone={SITE_TIMEZONE}
          actions={{
            publish: publishPostAction.bind(null, post.id),
            unpublish: unpublishPostAction.bind(null, post.id),
            schedule: schedulePostAction.bind(null, post.id),
            archive: archivePostAction.bind(null, post.id),
            restore: restorePostAction.bind(null, post.id),
          }}
        />

        <FeaturedPostPanel
          featured={post.featured}
          status={post.status}
          publishedAt={post.publishedAt}
          action={setFeaturedPostAction.bind(null, post.id, !post.featured)}
        />

        <PreviewLinksPanel
          tokens={previewTokens}
          timeZone={SITE_TIMEZONE}
          createAction={createPreviewLinkAction.bind(null, post.id)}
          revokeAction={revokePreviewLinkAction.bind(null, post.id)}
        />

        {post.status === 'draft' ? (
          <DeleteDraftPanel action={deleteDraftPostAction.bind(null, post.id)} />
        ) : null}
      </Container>
    </main>
  );
}

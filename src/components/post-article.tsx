import Link from 'next/link';
import { CaseStudySummary } from '@/components/case-study-summary';
import { CommentSection } from '@/components/comments/comment-section';
import type { CommentViewer } from '@/components/comments/types';
import { ContentBlocks } from '@/components/content-blocks';
import { Container } from '@/components/container';
import { JsonLd } from '@/components/json-ld';
import { PostCover } from '@/components/post-cover';
import { RelatedPosts } from '@/components/related-posts';
import { SeriesNav } from '@/components/series-nav';
import { TagList } from '@/components/tag-list';
import { formatDate } from '@/lib/format';
import { SITE_AUTHOR } from '@/lib/site';
import type { CommentThreadList } from '@/modules/comments/repository';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { PostDetail, PostSummary } from '@/modules/content/repository';

export type PostArticleVariant = 'blog' | 'work';

const VARIANT_COPY: Record<
  PostArticleVariant,
  { backHref: string; backLabel: string; footer: string }
> = {
  blog: { backHref: '/blog', backLabel: 'Blogs', footer: 'Volver a los blogs' },
  work: { backHref: '/work', backLabel: 'Trabajo', footer: 'Volver al portafolio' },
};

/**
 * Armazón compartido del detalle público. Blog y portafolio comparten cabecera,
 * portada, cuerpo y comentarios; solo el portafolio añade la ficha del caso y
 * ajusta los enlaces de vuelta.
 */
export function PostArticle({
  post,
  variant,
  timeZone,
  comments,
  viewer,
  turnstileSiteKey,
  jsonLd,
  related = [],
  seriesParts = [],
  preview = false,
}: {
  post: PostDetail;
  variant: PostArticleVariant;
  timeZone: string;
  /** Los enlaces de vista previa nunca muestran comentarios. */
  comments: CommentThreadList | null;
  viewer: CommentViewer | null;
  turnstileSiteKey?: string;
  jsonLd?: unknown;
  /** Relacionados visibles calculados en el servidor. */
  related?: readonly PostSummary[];
  /** Partes visibles de la serie, en orden, para la navegación anterior/siguiente. */
  seriesParts?: readonly PostSummary[];
  preview?: boolean;
}) {
  const copy = VARIANT_COPY[variant];

  return (
    <main id="main">
      <Container className="max-w-3xl">
        <article className="pt-12 pb-8 sm:pt-20">
          {preview ? (
            <div className="mb-8 rounded-card border border-amber-300 bg-amber-50 px-5 py-4 text-[13px] leading-relaxed text-amber-950">
              <strong className="font-semibold">Vista previa privada.</strong> Este enlace no se
              indexa ni muestra comentarios. Compártelo solo con quien deba revisar el borrador.
            </div>
          ) : null}

          <Link
            href={copy.backHref}
            className="group inline-flex items-center gap-2 text-[13px] font-medium text-accent transition-colors hover:text-accent-strong"
          >
            <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            {copy.backLabel}
          </Link>

          <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.12em] uppercase">
            <span className="font-semibold text-accent">{POST_TYPE_LABELS[post.postType]}</span>
            {post.publishedAt ? (
              <>
                <span aria-hidden className="text-line-strong">
                  ·
                </span>
                <time dateTime={post.publishedAt.toISOString()} className="text-muted">
                  {formatDate(post.publishedAt, timeZone)}
                </time>
              </>
            ) : null}
          </div>

          <h1 className="mt-4 text-headline text-balance">{post.title}</h1>

          <p className="mt-5 max-w-2xl text-xl leading-relaxed text-muted">{post.excerpt}</p>

          <p className="mt-6 text-sm text-muted">Por {SITE_AUTHOR}</p>

          <TagList tags={post.tags} className="mt-5" />

          {variant === 'work' ? (
            <CaseStudySummary caseStudy={post.caseStudy} title={post.title} />
          ) : null}

          {post.coverImage ? (
            <PostCover
              src={post.coverImage}
              alt={`Portada de ${post.title}`}
              preload
              className="mt-8 aspect-[16/9] w-full rounded-panel ring-1 ring-black/[0.04]"
            />
          ) : null}

          {seriesParts.length > 0 && post.series ? (
            <SeriesNav
              series={post.series}
              parts={seriesParts}
              currentPostId={post.id.toString()}
            />
          ) : null}

          <div className="mt-10 flex max-w-2xl flex-col gap-6 border-t border-line pt-10">
            <ContentBlocks blocks={post.content} schemaVersion={post.contentSchemaVersion} />
          </div>

          <RelatedPosts posts={related} timeZone={timeZone} />

          {comments ? (
            <CommentSection
              postId={post.id.toString()}
              comments={comments}
              viewer={viewer}
              timeZone={timeZone}
              turnstileSiteKey={turnstileSiteKey}
            />
          ) : null}

          <footer className="mt-14 border-t border-line pt-8">
            <Link
              href={copy.backHref}
              className="inline-flex items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-strong"
            >
              <span aria-hidden>←</span>
              {copy.footer}
            </Link>
          </footer>
        </article>
        {jsonLd ? <JsonLd data={jsonLd} /> : null}
      </Container>
    </main>
  );
}

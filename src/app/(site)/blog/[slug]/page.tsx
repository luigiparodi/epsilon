import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Container } from '@/components/container';
import { ContentBlocks } from '@/components/content-blocks';
import { CommentSection } from '@/components/comments/comment-section';
import { JsonLd } from '@/components/json-ld';
import { PostCover } from '@/components/post-cover';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { absoluteUrl, getSiteUrl, SITE_AUTHOR } from '@/lib/site';
import { getCurrentSession } from '@/modules/auth/guard';
import { listCommentThreads } from '@/modules/comments/repository';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import { findVisiblePostBySlug } from '@/modules/content/repository';
import { buildArticleJsonLd } from '@/modules/content/seo';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const db = await getDb();
  const result = await findVisiblePostBySlug(db, slug);

  if (!result) {
    return { title: 'Entrada no encontrada', robots: { index: false, follow: false } };
  }

  const { post } = result;
  const canonical = `/blog/${post.slug}`;
  const coverUrl = post.coverImage ? absoluteUrl(post.coverImage) : undefined;

  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.excerpt,
      url: canonical,
      ...(coverUrl ? { images: [{ url: coverUrl, alt: post.title }] } : {}),
      ...(post.publishedAt ? { publishedTime: post.publishedAt.toISOString() } : {}),
      modifiedTime: post.updatedAt.toISOString(),
    },
    twitter: coverUrl
      ? {
          card: 'summary_large_image',
          title: post.title,
          description: post.excerpt,
          images: [coverUrl],
        }
      : {
          card: 'summary',
          title: post.title,
          description: post.excerpt,
        },
  };
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params;
  const db = await getDb();
  const result = await findVisiblePostBySlug(db, slug);

  if (!result) {
    notFound();
  }

  if (result.historical) {
    // 308 conserva el método y el cuerpo, y es permanente para buscadores.
    permanentRedirect(`/blog/${result.post.slug}`);
  }

  const { post } = result;
  const { SITE_TIMEZONE, TURNSTILE_SITE_KEY } = getEnv();
  const [comments, session] = await Promise.all([
    listCommentThreads(db, post.id),
    getCurrentSession(),
  ]);
  const viewer = session
    ? {
        id: session.account._id.toString(),
        displayName: session.account.displayName,
        role: session.account.role,
        verified:
          session.account.role === 'admin' || session.account.emailVerifiedAt !== undefined,
      }
    : null;
  const jsonLd = buildArticleJsonLd(post, getSiteUrl());

  return (
    <main id="main">
      <Container className="max-w-3xl">
        <article className="pt-12 pb-8 sm:pt-20">
          <Link
            href="/blog"
            className="group inline-flex items-center gap-2 text-[13px] font-medium text-accent transition-colors hover:text-accent-strong"
          >
            <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            Blogs
          </Link>

          <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.12em] uppercase">
            <span className="font-semibold text-accent">{POST_TYPE_LABELS[post.postType]}</span>
            {post.publishedAt ? (
              <>
                <span aria-hidden className="text-line-strong">
                  ·
                </span>
                <time dateTime={post.publishedAt.toISOString()} className="text-muted">
                  {formatDate(post.publishedAt, SITE_TIMEZONE)}
                </time>
              </>
            ) : null}
          </div>

          <h1 className="mt-4 text-headline text-balance">{post.title}</h1>

          <p className="mt-5 max-w-2xl text-xl leading-relaxed text-muted">{post.excerpt}</p>

          <p className="mt-6 text-sm text-muted">Por {SITE_AUTHOR}</p>

          {post.coverImage ? (
            <PostCover
              src={post.coverImage}
              alt={`Portada de ${post.title}`}
              preload
              className="mt-8 aspect-[16/9] w-full rounded-panel ring-1 ring-black/[0.04]"
            />
          ) : null}

          <div className="mt-10 flex max-w-2xl flex-col gap-6 border-t border-line pt-10">
            <ContentBlocks blocks={post.content} schemaVersion={post.contentSchemaVersion} />
          </div>

          <CommentSection
            postId={post.id.toString()}
            comments={comments}
            viewer={viewer}
            timeZone={SITE_TIMEZONE}
            turnstileSiteKey={TURNSTILE_SITE_KEY}
          />

          <footer className="mt-14 border-t border-line pt-8">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-strong"
            >
              <span aria-hidden>←</span>
              Volver a los blogs
            </Link>
          </footer>
        </article>
        <JsonLd data={jsonLd} />
      </Container>
    </main>
  );
}

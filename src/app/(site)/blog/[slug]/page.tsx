import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { PostArticle } from '@/components/post-article';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { absoluteUrl, getSiteUrl } from '@/lib/site';
import { getCurrentSession } from '@/modules/auth/guard';
import { listCommentThreads } from '@/modules/comments/repository';
import { getPostDiscovery } from '@/modules/content/cache';
import { publicPath } from '@/modules/content/paths';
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
  const canonical = publicPath(post);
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

  const { post } = result;

  // Los casos de estudio y los slugs históricos siempre aterrizan en su URL
  // canónica; `/blog` no duplica contenido del portafolio.
  if (result.historical || post.postType === 'case_study') {
    permanentRedirect(publicPath(post));
  }

  const { SITE_TIMEZONE, TURNSTILE_SITE_KEY } = getEnv();
  const [comments, session, discovery] = await Promise.all([
    listCommentThreads(db, post.id),
    getCurrentSession(),
    getPostDiscovery(post),
  ]);
  const viewer = session
    ? {
        id: session.account._id.toString(),
        displayName: session.account.displayName,
        role: session.account.role,
      }
    : null;

  return (
    <PostArticle
      post={post}
      variant="blog"
      timeZone={SITE_TIMEZONE}
      comments={comments}
      viewer={viewer}
      turnstileSiteKey={TURNSTILE_SITE_KEY}
      jsonLd={buildArticleJsonLd(post, getSiteUrl())}
      related={discovery.related}
      seriesParts={discovery.seriesParts}
    />
  );
}

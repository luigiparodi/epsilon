import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostArticle } from '@/components/post-article';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { resolvePreviewToken } from '@/modules/content/preview';

type PageProps = { params: Promise<{ token: string }> };

// Un enlace de vista previa nunca debe servirse desde una caché pública.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Vista previa',
  robots: { index: false, follow: false, nocache: true },
};

export default async function PreviewPage({ params }: PageProps) {
  const { token } = await params;
  const post = await resolvePreviewToken(await getDb(), token);

  if (!post) {
    notFound();
  }

  const { SITE_TIMEZONE } = getEnv();

  return (
    <PostArticle
      post={post}
      variant={post.postType === 'case_study' ? 'work' : 'blog'}
      timeZone={SITE_TIMEZONE}
      comments={null}
      viewer={null}
      preview
    />
  );
}

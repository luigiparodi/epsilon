import type { Metadata } from 'next';
import Link from 'next/link';
import { PostMetadataForm } from '@/components/admin/post-metadata-form';
import { Container } from '@/components/container';
import type { PostMetadata } from '@/modules/content/post-metadata';
import { createPostAction } from '../actions';

export const metadata: Metadata = {
  title: 'Nueva entrada',
  robots: { index: false, follow: false },
};

const INITIAL_METADATA: PostMetadata = {
  title: '',
  excerpt: '',
  postType: 'article',
  slug: '',
  coverImage: '',
};

export default function NewPostPage() {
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
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Nueva entrada</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
            Completa los metadatos. La entrada se guarda como borrador y los bloques se editan
            después.
          </p>
        </header>

        <div className="mt-2">
          <PostMetadataForm
            mode="create"
            initial={INITIAL_METADATA}
            action={createPostAction}
          />
        </div>
      </Container>
    </main>
  );
}

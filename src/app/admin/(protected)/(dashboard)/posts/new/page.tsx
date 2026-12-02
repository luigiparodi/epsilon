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
};

export default function NewPostPage() {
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
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Panel editorial</p>
          <h1 className="mt-3 text-3xl tracking-tight">Nueva entrada</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
            Completa los metadatos. La entrada se guarda como borrador y los bloques se editan
            después.
          </p>
        </header>

        <div className="mt-8">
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

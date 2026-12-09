'use client';

import dynamic from 'next/dynamic';

// El formulario pesa lo suyo y solo lo necesita una cuenta con sesión. Al
// cargarlo sin SSR el HTML del blog no incluye su bundle.
const CommentComposer = dynamic(
  () => import('./comment-composer').then((mod) => mod.CommentComposer),
  { ssr: false },
);

export function CommentComposerLoader(props: {
  postId: string;
  turnstileSiteKey?: string;
}) {
  return <CommentComposer {...props} />;
}

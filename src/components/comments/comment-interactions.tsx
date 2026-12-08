'use client';

import dynamic from 'next/dynamic';

// Estos módulos se cargan después de la hidratación y solo cuando la persona
// tiene sesión: la lectura anónima del blog no descarga su JavaScript.
const CommentActions = dynamic(
  () => import('./comment-actions').then((mod) => mod.CommentActions),
  { ssr: false },
);
const ReplyToggle = dynamic(
  () => import('./reply-toggle').then((mod) => mod.ReplyToggle),
  { ssr: false },
);

type Props =
  | { mode: 'own'; commentId: string; body: string }
  | {
      mode: 'reply';
      postId: string;
      parentId: string;
      turnstileSiteKey?: string;
    };

export function CommentInteractions(props: Props) {
  if (props.mode === 'own') {
    return <CommentActions commentId={props.commentId} body={props.body} />;
  }

  return (
    <ReplyToggle
      postId={props.postId}
      parentId={props.parentId}
      turnstileSiteKey={props.turnstileSiteKey}
    />
  );
}

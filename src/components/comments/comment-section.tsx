import Link from 'next/link';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { buttonStyles } from '@/components/ui/button';
import type { CommentThreadList } from '@/modules/comments/repository';
import { COMMENT_ROOT_LIMIT } from '@/modules/comments/comment';
import { CommentComposerLoader } from './comment-composer-loader';
import { CommentItem } from './comment-item';
import type { CommentViewer } from './types';

function SignInPrompt() {
  return (
    <div className="rounded-card border border-line bg-surface-raised p-5 shadow-card sm:p-6">
      <p className="text-[15px] font-medium text-ink">Únete a la conversación</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        Necesitas una cuenta para comentar. Crear una toma menos de un minuto y solo pedimos tu
        correo.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <AuthDialogTrigger
          mode="login"
          className={buttonStyles({ size: 'sm', variant: 'primary' })}
        >
          Ingresar
        </AuthDialogTrigger>
        <AuthDialogTrigger
          mode="register"
          className={buttonStyles({ size: 'sm', variant: 'secondary' })}
        >
          Crear cuenta
        </AuthDialogTrigger>
      </div>
    </div>
  );
}

function VerificationPrompt() {
  return (
    <div className="rounded-card border border-warning/20 bg-warning-soft/70 p-5 sm:p-6">
      <p className="text-[15px] font-medium text-ink">Verifica tu correo para comentar</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        Te enviamos un enlace al crear la cuenta. Si no lo encuentras, puedes pedir otro desde tu
        cuenta.
      </p>
      <Link
        href="/account"
        className={`${buttonStyles({ size: 'sm', variant: 'primary' })} mt-4`}
      >
        Ir a mi cuenta
      </Link>
    </div>
  );
}

export function CommentSection({
  postId,
  comments,
  viewer,
  timeZone,
  turnstileSiteKey,
}: {
  postId: string;
  comments: CommentThreadList;
  viewer: CommentViewer | null;
  timeZone: string;
  turnstileSiteKey?: string;
}) {
  return (
    <section aria-labelledby="comments-title" className="mt-14 border-t border-line pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="comments-title" className="text-2xl font-semibold tracking-tight">
          Comentarios
        </h2>
        <p className="text-[13px] text-muted tabular-nums">
          {comments.total} {comments.total === 1 ? 'mensaje' : 'mensajes'}
        </p>
      </div>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Conversación abierta para personas con cuenta verificada. Responde con respeto; puedes
        editar o eliminar tus mensajes.
      </p>

      <div className="mt-6">
        {viewer === null ? (
          <SignInPrompt />
        ) : viewer.verified ? (
          <CommentComposerLoader
            postId={postId}
            turnstileSiteKey={turnstileSiteKey}
          />
        ) : (
          <VerificationPrompt />
        )}
      </div>

      {comments.threads.length === 0 ? (
        <p className="mt-10 rounded-card bg-surface-raised p-6 text-center text-[14px] text-muted shadow-card ring-1 ring-black/[0.04]">
          Todavía no hay comentarios. Si tienes cuenta, abre la conversación.
        </p>
      ) : (
        <>
          <ol className="mt-10 space-y-4">
            {comments.threads.map((thread) => (
              <li key={thread.root.id}>
                <CommentItem
                  comment={thread.root}
                  replies={thread.replies}
                  postId={postId}
                  viewer={viewer}
                  timeZone={timeZone}
                  turnstileSiteKey={turnstileSiteKey}
                />
              </li>
            ))}
          </ol>
          {comments.truncated ? (
            <p className="mt-6 text-[13px] text-muted">
              Se muestran los últimos {COMMENT_ROOT_LIMIT} hilos. Las conversaciones anteriores
              siguen guardadas.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

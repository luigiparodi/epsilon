import Link from 'next/link';
import type { PostStatus } from '@/db/collections';
import { Alert } from '@/components/ui/alert';
import { Button, buttonStyles } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { utcToZonedInputValue } from '@/lib/timezone';
import { POST_STATUS_LABELS } from '@/modules/content/labels';
import { PostStatusBadge } from './post-status-badge';
import { ScheduleForm } from './schedule-form';

type BoundAction = (formData: FormData) => void | Promise<void>;

export interface PostPublicationActions {
  publish: BoundAction;
  unpublish: BoundAction;
  schedule: BoundAction;
  archive: BoundAction;
  restore: BoundAction;
}

export function PostPublicationPanel({
  status,
  slug,
  publishedAt,
  blockCount,
  timeZone,
  actions,
}: {
  status: PostStatus;
  slug: string;
  publishedAt?: Date;
  blockCount: number;
  timeZone: string;
  actions: PostPublicationActions;
}) {
  const publishable = blockCount > 0;
  const now = new Date();
  const scheduledForLater =
    status === 'scheduled' && publishedAt !== undefined && publishedAt > now;
  const visible =
    status === 'published' || (status === 'scheduled' && publishedAt !== undefined && publishedAt <= now);
  const scheduleValue = publishedAt ? utcToZonedInputValue(publishedAt, timeZone) : '';

  return (
    <section className="mt-10 rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-accent">Publicación</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Estado de la entrada</h2>
        </div>
        <PostStatusBadge status={status} />
      </div>

      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
        {status === 'draft' ? (
          'La entrada solo es visible en el panel. Publícala cuando el contenido esté listo.'
        ) : null}
        {status === 'scheduled' && publishedAt ? (
          scheduledForLater ? (
            <>Se publicará automáticamente el {formatDateTime(publishedAt, timeZone)}.</>
          ) : (
            <>
              La fecha programada ({formatDateTime(publishedAt, timeZone)}) ya pasó; la entrada
              es visible en el blog.
            </>
          )
        ) : null}
        {status === 'published' && publishedAt ? (
          <>Visible en el blog desde el {formatDateTime(publishedAt, timeZone)}.</>
        ) : null}
        {status === 'published' && !publishedAt ? (
          'Visible en el blog.'
        ) : null}
        {status === 'archived' ? (
          'Fuera del blog. Conserva su slug, su contenido y su historial de publicación.'
        ) : null}
      </p>

      {!publishable && status !== 'published' ? (
        <div className="mt-5">
          <Alert>
            Agrega al menos un bloque de contenido y guárdalo antes de publicar o programar la
            entrada.
          </Alert>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-start gap-2">
        {status === 'draft' && publishable ? (
          <form action={actions.publish}>
            <Button type="submit" size="md">
              Publicar ahora
            </Button>
          </form>
        ) : null}

        {status === 'scheduled' ? (
          <>
            <form action={actions.publish}>
              <Button type="submit" size="md">
                Publicar ahora
              </Button>
            </form>
            <form action={actions.unpublish}>
              <Button type="submit" variant="secondary" size="md">
                Cancelar programación
              </Button>
            </form>
          </>
        ) : null}

        {status === 'published' ? (
          <>
            {visible ? (
              <Link
                href={`/blog/${slug}`}
                target="_blank"
                rel="noreferrer"
                className={buttonStyles({ variant: 'secondary', size: 'md' })}
              >
                Ver en el blog
              </Link>
            ) : null}
            <form action={actions.unpublish}>
              <Button type="submit" variant="secondary" size="md">
                Despublicar
              </Button>
            </form>
            <form action={actions.archive}>
              <Button type="submit" variant="danger" size="md">
                Archivar
              </Button>
            </form>
          </>
        ) : null}

        {status === 'archived' ? (
          <form action={actions.restore}>
            <Button type="submit" variant="secondary" size="md">
              Restaurar como borrador
            </Button>
          </form>
        ) : null}
      </div>

      {status === 'draft' && publishable ? (
        <div className="mt-6 rounded-field bg-surface p-4 ring-1 ring-line">
          <p className="text-sm font-semibold">Programar publicación</p>
          <p className="mt-1 text-[13px] text-muted">
            La entrada se hará visible sola cuando llegue la fecha, sin intervención manual.
          </p>
          <div className="mt-3">
            <ScheduleForm
              action={actions.schedule}
              initialValue=""
              timeZone={timeZone}
              submitLabel="Programar"
            />
          </div>
        </div>
      ) : null}

      {status === 'scheduled' ? (
        <div className="mt-6 rounded-field bg-surface p-4 ring-1 ring-line">
          <p className="text-sm font-semibold">Reprogramar</p>
          <p className="mt-1 text-[13px] text-muted">
            Solo se admiten fechas futuras; la hora se interpreta en la zona del sitio.
          </p>
          <div className="mt-3">
            <ScheduleForm
              action={actions.schedule}
              initialValue={scheduleValue}
              timeZone={timeZone}
              submitLabel="Reprogramar"
            />
          </div>
        </div>
      ) : null}

      <p className="mt-6 text-xs text-muted">
        Estado actual: {POST_STATUS_LABELS[status]}. Los cambios de estado no modifican el
        contenido ni el slug.
      </p>
    </section>
  );
}

import type { PostStatus } from '@/db/collections';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function FeaturedPostPanel({
  featured,
  status,
  publishedAt,
  action,
}: {
  featured: boolean;
  status: PostStatus;
  publishedAt?: Date;
  action: () => void | Promise<void>;
}) {
  const now = new Date();
  const visible =
    status === 'published' ||
    (status === 'scheduled' && publishedAt !== undefined && publishedAt <= now);

  return (
    <section className="mt-8 rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-accent">Portada</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Nota destacada</h2>
        </div>
        {featured ? (
          <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">
            En portada
          </span>
        ) : null}
      </div>

      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
        La portada reserva el hero para una sola entrada. Al destacar esta, la anterior deja de
        estarlo. Si no hay ninguna marcada, se muestra la última publicada.
      </p>

      {visible ? (
        <form action={action} className="mt-6">
          <Button type="submit" variant={featured ? 'secondary' : 'primary'} size="md">
            {featured ? 'Quitar de la portada' : 'Destacar en la portada'}
          </Button>
        </form>
      ) : (
        <div className="mt-5">
          <Alert>
            Solo una entrada visible en el blog puede destacarse. Publica esta entrada o espera a
            que llegue su fecha de programación.
          </Alert>
        </div>
      )}
    </section>
  );
}

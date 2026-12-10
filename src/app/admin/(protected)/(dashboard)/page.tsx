import type { Metadata } from 'next';
import Link from 'next/link';
import { PostStatusBadge } from '@/components/admin/post-status-badge';
import { AdminPageHeader } from '@/components/admin/page-header';
import { AdminSection } from '@/components/admin/admin-section';
import { AdminStatCard } from '@/components/admin/stat-card';
import { PublicationsChart } from '@/components/admin/metrics/charts-loader';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { requireAdmin } from '@/modules/auth/guard';
import {
  type AdminPostList,
  listAdminPosts,
} from '@/modules/content/admin';
import { listAdminComments, type AdminComment } from '@/modules/comments/repository';
import {
  getDashboardMetrics,
  type DashboardMetrics,
} from '@/modules/metrics/dashboard-metrics';

export const metadata: Metadata = {
  title: 'Panel',
  robots: { index: false, follow: false },
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ cambiada?: string }>;
}) {
  const { account } = await requireAdmin();
  const params = await searchParams;
  const { SITE_TIMEZONE } = getEnv();
  const db = await getDb();

  const [metricsResult, postsResult, commentsResult] = await Promise.allSettled([
    getDashboardMetrics(db, { timeZone: SITE_TIMEZONE }),
    listAdminPosts(db, { page: 1, pageSize: 5 }),
    listAdminComments(db, { status: 'visible', limit: 4 }),
  ]);

  if (metricsResult.status === 'rejected') {
    console.error('No se pudieron cargar las métricas del panel.', metricsResult.reason);
  }
  if (postsResult.status === 'rejected') {
    console.error('No se pudieron cargar las entradas recientes.', postsResult.reason);
  }
  if (commentsResult.status === 'rejected') {
    console.error('No se pudieron cargar los comentarios recientes.', commentsResult.reason);
  }

  const metrics: DashboardMetrics | null =
    metricsResult.status === 'fulfilled' ? metricsResult.value : null;
  const recentPosts: AdminPostList | null =
    postsResult.status === 'fulfilled' ? postsResult.value : null;
  const recentComments: AdminComment[] =
    commentsResult.status === 'fulfilled' ? commentsResult.value : [];

  const firstName = account.displayName.split(' ')[0] ?? account.displayName;

  const stats = metrics
    ? [
        {
          label: 'Publicadas',
          value: metrics.totals.published,
          hint: 'Visibles en el blog',
          tone: 'accent' as const,
          href: '/admin/posts?status=published',
        },
        {
          label: 'Programadas',
          value: metrics.totals.scheduled,
          hint: 'Saldrán en su fecha',
          tone: 'warning' as const,
          href: '/admin/posts?status=scheduled',
        },
        {
          label: 'Borradores',
          value: metrics.totals.drafts,
          hint: 'Trabajo en curso',
          tone: 'neutral' as const,
          href: '/admin/posts?status=draft',
        },
        {
          label: 'Archivadas',
          value: metrics.totals.archived,
          hint: 'Fuera del blog',
          tone: 'neutral' as const,
          href: '/admin/posts?status=archived',
        },
      ]
    : [];

  return (
    <main id="main">
      <Container className="py-12 lg:py-14">
        <AdminPageHeader
          eyebrow="Panel"
          title={`Hola, ${firstName}.`}
          description="Este es el punto de partida del área editorial. Revisa el pulso del blog y entra directo a lo que necesita atención."
          actions={
            <>
              <Link
                href="/admin/metrics"
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                Ver métricas
              </Link>
              <Link href="/admin/posts/new" className={buttonStyles({ size: 'sm' })}>
                Nueva entrada
              </Link>
            </>
          }
        />

        {params.cambiada === '1' ? (
          <div className="mb-6 max-w-xl">
            <Alert tone="success">Contraseña actualizada.</Alert>
          </div>
        ) : null}

        {metrics ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <AdminStatCard
                key={stat.label}
                label={stat.label}
                value={stat.value}
                hint={stat.hint}
                tone={stat.tone}
                href={stat.href}
              />
            ))}
          </div>
        ) : (
          <Alert>No pudimos cargar los contadores del panel.</Alert>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <AdminSection
            className="lg:col-span-2"
            title="Ritmo editorial"
            description="Entradas publicadas en los últimos doce meses."
            action={
              <Link
                href="/admin/metrics"
                className="text-[13px] font-medium text-accent hover:underline"
              >
                Ver métricas →
              </Link>
            }
          >
            {metrics ? (
              <div className="h-[230px]">
                <PublicationsChart data={metrics.publications} />
              </div>
            ) : (
              <p className="py-10 text-center text-[13px] text-muted">
                Las métricas no están disponibles ahora mismo.
              </p>
            )}
          </AdminSection>

          <AdminSection
            title="Comunidad"
            description="Actividad de las cuentas de miembro."
            action={
              <Link
                href="/admin/comments"
                className="text-[13px] font-medium text-accent hover:underline"
              >
                Moderar
              </Link>
            }
          >
            {metrics ? (
              <dl className="divide-y divide-line/70">
                <div className="flex items-baseline justify-between gap-4 pb-3">
                  <dt className="text-[13px] text-muted">Comentarios visibles</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {metrics.totals.visibleComments}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-[13px] text-muted">Miembros</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {metrics.totals.members}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-[13px] text-muted">Sesiones activas</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {metrics.totals.activeSessions}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 pt-3">
                  <dt className="text-[13px] text-muted">Este mes</dt>
                  <dd className="text-[13px] text-muted tabular-nums">
                    {metrics.current.comments} comentarios · {metrics.current.members} miembros
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="py-6 text-[13px] text-muted">
                La actividad de la comunidad no está disponible.
              </p>
            )}
          </AdminSection>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <AdminSection
            title="Últimos comentarios"
            description="Lo más reciente de la conversación."
            action={
              <Link
                href="/admin/comments"
                className="text-[13px] font-medium text-accent hover:underline"
              >
                Ver todos
              </Link>
            }
          >
            {recentComments.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-muted">
                Todavía no hay comentarios visibles. Cuando alguien comente, aparecerá aquí.
              </p>
            ) : (
              <ul className="divide-y divide-line/70">
                {recentComments.map((comment) => (
                  <li key={comment.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="min-w-0 text-[13px]">
                        <span className="font-medium text-ink">{comment.authorName}</span>
                        {comment.postSlug ? (
                          <>
                            {' '}
                            en{' '}
                            <Link
                              href={`/blog/${comment.postSlug}#comment-${comment.id}`}
                              className="text-accent hover:underline"
                              target="_blank"
                              rel="noreferrer"
                            >
                              {comment.postTitle}
                            </Link>
                          </>
                        ) : (
                          <span className="text-muted"> en {comment.postTitle}</span>
                        )}
                      </p>
                      <time
                        dateTime={comment.createdAt.toISOString()}
                        className="shrink-0 text-[11px] text-muted"
                      >
                        {formatDate(comment.createdAt, SITE_TIMEZONE)}
                      </time>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">
                      {comment.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          <AdminSection
            title="Entradas recientes"
            description="Lo último que tocaste en el editor."
            action={
              <Link
                href="/admin/posts"
                className="text-[13px] font-medium text-accent hover:underline"
              >
                Ver todas
              </Link>
            }
          >
            {!recentPosts || recentPosts.items.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-muted">
                Todavía no hay entradas. Crea la primera para empezar.
              </p>
            ) : (
              <ul className="divide-y divide-line/70">
                {recentPosts.items.map((post) => (
                  <li
                    key={post.id}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/posts/${post.id}/edit`}
                        className="block truncate text-[14px] font-medium text-ink transition-colors hover:text-accent"
                      >
                        {post.title}
                      </Link>
                      <p className="mt-0.5 text-[12px] text-muted">
                        Actualizada {formatDate(post.updatedAt, SITE_TIMEZONE)}
                      </p>
                    </div>
                    <PostStatusBadge status={post.status} />
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>
        </div>
      </Container>
    </main>
  );
}

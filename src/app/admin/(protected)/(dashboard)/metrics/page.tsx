import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/page-header';
import { AdminSection } from '@/components/admin/admin-section';
import { AdminStatCard } from '@/components/admin/stat-card';
import {
  CommentsChart,
  MembersChart,
  PublicationsChart,
  StatusDonut,
  TopPostsChart,
  TypeDonut,
} from '@/components/admin/metrics/charts-loader';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { requireAdmin } from '@/modules/auth/guard';
import {
  getDashboardMetrics,
  type DashboardMetrics,
} from '@/modules/metrics/dashboard-metrics';

export const metadata: Metadata = {
  title: 'Métricas',
  robots: { index: false, follow: false },
};

export default async function AdminMetricsPage() {
  await requireAdmin();
  const { SITE_TIMEZONE } = getEnv();
  let metrics: DashboardMetrics | null = null;

  try {
    metrics = await getDashboardMetrics(await getDb(), { timeZone: SITE_TIMEZONE });
  } catch (error) {
    console.error('No se pudieron cargar las métricas.', error);
  }

  return (
    <main id="main">
      <Container className="py-12 lg:py-14">
        <AdminPageHeader
          eyebrow="Panel editorial"
          title="Métricas"
          description="El pulso del blog: lo que publicas, la conversación que genera y quién se suma. Todo se calcula con los datos de tu propia base."
          actions={
            <Link
              href="/admin/posts/new"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              Nueva entrada
            </Link>
          }
        />

        {metrics === null ? (
          <Alert>No pudimos calcular las métricas. Intenta de nuevo en unos segundos.</Alert>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <AdminStatCard
                label="Publicadas"
                value={metrics.totals.published}
                hint="Visibles en el blog"
                tone="accent"
                href="/admin/posts?status=published"
              />
              <AdminStatCard
                label="Comentarios visibles"
                value={metrics.totals.visibleComments}
                hint={
                  metrics.totals.hiddenComments > 0
                    ? `${metrics.totals.hiddenComments} ocultos por moderación`
                    : 'Sin comentarios ocultos'
                }
                tone="success"
                href="/admin/comments?estado=visible"
              />
              <AdminStatCard
                label="Miembros"
                value={metrics.totals.members}
                hint="Cuentas activas"
                tone="accent"
              />
              <AdminStatCard
                label="Sesiones activas"
                value={metrics.totals.activeSessions}
                hint="Dispositivos con sesión vigente"
                tone="neutral"
              />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <AdminSection
                title="Publicaciones por mes"
                description="Entradas publicadas según su fecha de publicación."
              >
                <div className="h-[240px]">
                  <PublicationsChart data={metrics.publications} />
                </div>
              </AdminSection>

              <AdminSection
                title="Comentarios por mes"
                description="Comentarios y respuestas creados; no cuenta los eliminados."
              >
                <div className="h-[240px]">
                  <CommentsChart data={metrics.comments} />
                </div>
              </AdminSection>

              <AdminSection
                title="Nuevos miembros por mes"
                description="Cuentas de miembro creadas en el periodo."
              >
                <div className="h-[240px]">
                  <MembersChart data={metrics.members} />
                </div>
              </AdminSection>

              <AdminSection
                title="Este mes"
                description="Lo que va del mes en curso, comparado con el total."
              >
                <dl className="divide-y divide-line/70">
                  {[
                    {
                      label: 'Publicaciones',
                      value: metrics.current.publications,
                      total: metrics.totals.published,
                    },
                    {
                      label: 'Comentarios',
                      value: metrics.current.comments,
                      total: metrics.totals.comments,
                    },
                    {
                      label: 'Miembros nuevos',
                      value: metrics.current.members,
                      total: metrics.totals.members,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <dt className="text-[13px] text-muted">{row.label}</dt>
                      <dd className="flex items-baseline gap-2">
                        <span className="text-2xl font-semibold tracking-tight tabular-nums">
                          {row.value}
                        </span>
                        <span className="text-[12px] text-muted tabular-nums">
                          de {row.total}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 border-t border-line/70 pt-4 text-[12px] leading-relaxed text-muted">
                  {formatDateTime(metrics.generatedAt, SITE_TIMEZONE)} · ventana de doce meses.
                </p>
              </AdminSection>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <AdminSection
                title="Entradas por estado"
                description="Cómo se reparte el archivo editorial."
              >
                <StatusDonut data={metrics.byStatus} />
              </AdminSection>

              <AdminSection
                title="Entradas por tipo"
                description="El formato que más usas para contar."
              >
                <TypeDonut data={metrics.byType} />
              </AdminSection>
            </div>

            <div className="mt-6">
              <AdminSection
                title="Entradas con más conversación"
                description="Ranking por comentarios visibles."
                action={
                  metrics.topPosts.length > 0 ? (
                    <Link
                      href="/admin/comments"
                      className="text-[13px] font-medium text-accent hover:underline"
                    >
                      Moderar
                    </Link>
                  ) : null
                }
              >
                <TopPostsChart data={metrics.topPosts} />
              </AdminSection>
            </div>

            <p className="mt-8 max-w-2xl text-[12px] leading-relaxed text-muted">
              Las métricas se calculan en el servidor a partir de las colecciones de MongoDB. No
              hay analítica externa, cookies de seguimiento ni envío de datos a terceros.
            </p>
          </>
        )}
      </Container>
    </main>
  );
}

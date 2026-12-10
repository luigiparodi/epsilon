'use client';

import dynamic from 'next/dynamic';

function ChartSkeleton() {
  return (
    <div
      aria-hidden
      className="h-[220px] w-full animate-pulse rounded-xl bg-line/25"
    />
  );
}

/**
 * Recharts solo se descarga en las rutas del panel y nunca se renderiza en el
 * servidor: el sitio público no paga su peso. El esqueleto evita saltos de
 * diseño mientras llega el trozo de JavaScript.
 */
export const PublicationsChart = dynamic(
  () => import('./charts').then((module) => module.PublicationsChart),
  { ssr: false, loading: ChartSkeleton },
);

export const CommentsChart = dynamic(
  () => import('./charts').then((module) => module.CommentsChart),
  { ssr: false, loading: ChartSkeleton },
);

export const MembersChart = dynamic(
  () => import('./charts').then((module) => module.MembersChart),
  { ssr: false, loading: ChartSkeleton },
);

export const StatusDonut = dynamic(
  () => import('./charts').then((module) => module.StatusDonut),
  { ssr: false, loading: ChartSkeleton },
);

export const TypeDonut = dynamic(
  () => import('./charts').then((module) => module.TypeDonut),
  { ssr: false, loading: ChartSkeleton },
);

export const TopPostsChart = dynamic(
  () => import('./charts').then((module) => module.TopPostsChart),
  { ssr: false, loading: ChartSkeleton },
);

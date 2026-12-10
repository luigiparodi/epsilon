'use client';

import type { ReactNode } from 'react';
import type { PostStatus, PostType } from '@/db/collections';
import type {
  MetricSlice,
  MonthPoint,
  TopPostMetric,
} from '@/modules/metrics/dashboard-metrics';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const ACCENT = '#0066cc';
const SUCCESS = '#1d7f3f';
const WARNING = '#8a4b00';
const INK_SOFT = '#424245';
const MUTED = '#6e6e73';
const GRID = 'rgb(0 0 0 / 0.06)';

const AXIS_TICK = { fontSize: 11, fill: MUTED } as const;

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid rgb(0 0 0 / 0.08)',
  boxShadow: '0 12px 30px rgb(0 0 0 / 0.12)',
  fontSize: 12,
  padding: '8px 12px',
} as const;

const STATUS_COLORS: Record<PostStatus, string> = {
  published: ACCENT,
  scheduled: WARNING,
  draft: '#9a9aa0',
  archived: INK_SOFT,
};

const TYPE_COLORS: Record<PostType, string> = {
  article: ACCENT,
  deep_dive: SUCCESS,
  case_study: WARNING,
};

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[140px] items-center justify-center rounded-xl bg-surface/80 px-6 text-center text-[13px] leading-relaxed text-muted">
      {message}
    </div>
  );
}

function ChartFrame({
  caption,
  rows,
  valueLabel,
  children,
}: {
  caption: string;
  rows: { label: string; value: number }[];
  valueLabel: string;
  children: ReactNode;
}) {
  return (
    <figure className="m-0 h-full">
      <figcaption className="sr-only">{caption}</figcaption>
      <div role="img" aria-label={caption} className="h-full w-full">
        {children}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Periodo</th>
            <th scope="col">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function areaGradient(id: string, color: string) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={0.24} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </linearGradient>
  );
}

export function PublicationsChart({ data }: { data: MonthPoint[] }) {
  const total = data.reduce((sum, point) => sum + point.value, 0);

  return (
    <ChartFrame
      caption="Publicaciones por mes en los últimos doce meses"
      valueLabel="Publicaciones"
      rows={data.map((point) => ({ label: point.label, value: point.value }))}
    >
      {total === 0 ? (
        <EmptyChart message="Aún no hay publicaciones en este periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>{areaGradient('publications-fill', ACCENT)}</defs>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: MUTED }}
              cursor={{ stroke: ACCENT, strokeOpacity: 0.25 }}
            />
            <Area
              type="monotone"
              dataKey="value"
              name="Publicaciones"
              stroke={ACCENT}
              strokeWidth={2}
              fill="url(#publications-fill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function CommentsChart({ data }: { data: MonthPoint[] }) {
  const total = data.reduce((sum, point) => sum + point.value, 0);

  return (
    <ChartFrame
      caption="Comentarios por mes en los últimos doce meses"
      valueLabel="Comentarios"
      rows={data.map((point) => ({ label: point.label, value: point.value }))}
    >
      {total === 0 ? (
        <EmptyChart message="Aún no hay comentarios en este periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: MUTED }}
              cursor={{ fill: 'rgb(0 0 0 / 0.035)' }}
            />
            <Bar
              dataKey="value"
              name="Comentarios"
              fill={ACCENT}
              radius={[6, 6, 0, 0]}
              maxBarSize={34}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

export function MembersChart({ data }: { data: MonthPoint[] }) {
  const total = data.reduce((sum, point) => sum + point.value, 0);

  return (
    <ChartFrame
      caption="Nuevos miembros por mes en los últimos doce meses"
      valueLabel="Miembros"
      rows={data.map((point) => ({ label: point.label, value: point.value }))}
    >
      {total === 0 ? (
        <EmptyChart message="Aún no hay miembros nuevos en este periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>{areaGradient('members-fill', SUCCESS)}</defs>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: MUTED }}
              cursor={{ stroke: SUCCESS, strokeOpacity: 0.25 }}
            />
            <Area
              type="monotone"
              dataKey="value"
              name="Miembros"
              stroke={SUCCESS}
              strokeWidth={2}
              fill="url(#members-fill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </ChartFrame>
  );
}

function Donut({
  caption,
  data,
  colors,
  centerLabel,
}: {
  caption: string;
  data: MetricSlice[];
  colors: Record<string, string>;
  centerLabel: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const visible = data.filter((item) => item.value > 0);

  if (total === 0) {
    return <EmptyChart message="Todavía no hay datos para este gráfico." />;
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
      <div
        role="img"
        aria-label={caption}
        className="relative h-[170px] w-[170px] shrink-0"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie
              data={visible}
              dataKey="value"
              nameKey="label"
              innerRadius="64%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="#ffffff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {visible.map((item) => (
                <Cell key={item.key} fill={colors[item.key] ?? MUTED} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: MUTED }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{total}</span>
          <span className="text-[11px] font-medium tracking-wide text-muted uppercase">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2.5">
        {data.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-4 text-[13px]">
            <span className="flex items-center gap-2 text-muted">
              <span
                aria-hidden
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: colors[item.key] ?? MUTED }}
              />
              {item.label}
            </span>
            <span className="font-medium text-ink tabular-nums">{item.value}</span>
          </li>
        ))}
      </ul>
      <p className="sr-only">{caption}</p>
    </div>
  );
}

export function StatusDonut({ data }: { data: MetricSlice<PostStatus>[] }) {
  return (
    <Donut
      caption="Distribución de entradas por estado"
      data={data}
      colors={STATUS_COLORS}
      centerLabel="entradas"
    />
  );
}

export function TypeDonut({ data }: { data: MetricSlice<PostType>[] }) {
  return (
    <Donut
      caption="Distribución de entradas por tipo"
      data={data}
      colors={TYPE_COLORS}
      centerLabel="entradas"
    />
  );
}

export function TopPostsChart({ data }: { data: TopPostMetric[] }) {
  if (data.length === 0) {
    return <EmptyChart message="Todavía no hay comentarios en las entradas." />;
  }

  const chartData = data.map((item) => ({
    ...item,
    shortTitle: item.title.length > 30 ? `${item.title.slice(0, 29)}…` : item.title,
  }));
  const height = Math.max(150, chartData.length * 46);

  return (
    <ChartFrame
      caption="Entradas con más comentarios visibles"
      valueLabel="Comentarios"
      rows={chartData.map((item) => ({ label: item.title, value: item.comments }))}
    >
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            accessibilityLayer={false}
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 12, bottom: 4, left: 0 }}
          >
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis
              type="number"
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
            />
            <YAxis
              type="category"
              dataKey="shortTitle"
              width={170}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: '#1d1d1f' }}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: MUTED }}
              cursor={{ fill: 'rgb(0 0 0 / 0.035)' }}
            />
            <Bar
              dataKey="comments"
              name="Comentarios"
              fill={ACCENT}
              radius={[0, 6, 6, 0]}
              maxBarSize={16}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

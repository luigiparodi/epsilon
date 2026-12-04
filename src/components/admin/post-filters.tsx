import Link from 'next/link';
import { cx } from '@/lib/cx';
import { adminPostsHref } from '@/lib/admin-posts-url';
import {
  POST_STATUSES,
  POST_TYPES,
  type AdminPostCounts,
  type AdminStatusFilter,
  type AdminTypeFilter,
} from '@/modules/content/admin';
import { POST_STATUS_LABELS, POST_TYPE_LABELS } from '@/modules/content/labels';

export interface PostFilterTabsProps {
  status: AdminStatusFilter;
  postType: AdminTypeFilter;
  counts: AdminPostCounts;
}

const tabBase =
  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] transition-colors duration-200';
const tabActive = 'bg-surface-raised text-ink shadow-sm';
const tabIdle = 'text-muted hover:text-ink';

const FILTERS: readonly { value: AdminStatusFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  ...POST_STATUSES.map((status) => ({ value: status, label: POST_STATUS_LABELS[status] })),
];

const TYPE_FILTERS: readonly { value: AdminTypeFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  ...POST_TYPES.map((type) => ({ value: type, label: POST_TYPE_LABELS[type] })),
];

export function PostFilters({ status, postType, counts }: PostFilterTabsProps) {
  return (
    <section aria-label="Filtros de entradas" className="flex flex-col gap-3 pb-6">
      <nav aria-label="Filtrar por estado">
        <ul className="inline-flex flex-wrap items-center gap-1 rounded-full bg-line/40 p-1">
          {FILTERS.map((filter) => {
            const active = filter.value === status;
            const count = counts[filter.value];

            return (
              <li key={filter.value}>
                <Link
                  href={adminPostsHref({ status: filter.value, type: postType })}
                  aria-current={active ? 'page' : undefined}
                  className={cx(tabBase, active ? tabActive : tabIdle)}
                >
                  {filter.label}
                  <span className="text-[11px] tabular-nums opacity-60">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Filtrar por tipo">
        <ul className="inline-flex flex-wrap items-center gap-1 rounded-full bg-line/30 p-1">
          {TYPE_FILTERS.map((filter) => {
            const active = filter.value === postType;

            return (
              <li key={filter.value}>
                <Link
                  href={adminPostsHref({ status, type: filter.value })}
                  aria-current={active ? 'page' : undefined}
                  className={cx(tabBase, active ? tabActive : tabIdle)}
                >
                  {filter.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </section>
  );
}

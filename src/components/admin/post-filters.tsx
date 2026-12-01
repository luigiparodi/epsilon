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
  'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors';
const tabActive = 'border-accent bg-accent-soft text-accent-strong';
const tabIdle = 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink';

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
    <section aria-label="Filtros de entradas" className="flex flex-col gap-4 py-6">
      <nav aria-label="Filtrar por estado">
        <ul className="flex flex-wrap gap-2">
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
                  <span className="font-mono text-[0.6875rem] tracking-widest opacity-80">
                    {count}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Filtrar por tipo">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {TYPE_FILTERS.map((filter) => {
            const active = filter.value === postType;

            return (
              <li key={filter.value}>
                <Link
                  href={adminPostsHref({ status, type: filter.value })}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'font-mono tracking-widest uppercase transition-colors',
                    active ? 'text-accent-strong' : 'text-muted hover:text-ink',
                  )}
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

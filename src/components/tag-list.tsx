import Link from 'next/link';
import type { PostTag } from '@/db/collections';
import { tagPath } from '@/modules/content/paths';

/** Enlaces de etiqueta reutilizables en el detalle y las páginas de archivo. */
export function TagList({
  tags,
  className = '',
}: {
  tags?: readonly PostTag[];
  className?: string;
}) {
  if (!tags || tags.length === 0) {
    return null;
  }

  return (
    <ul aria-label="Etiquetas" className={`flex flex-wrap gap-2 ${className}`}>
      {tags.map((tag) => (
        <li key={tag.slug}>
          <Link
            href={tagPath(tag.slug)}
            className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-[12px] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
          >
            {tag.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

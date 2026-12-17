import { SEARCH_PATH } from '@/modules/content/paths';
import { SEARCH_QUERY_MAX_LENGTH } from '@/modules/content/search-text';

/**
 * Formulario de búsqueda nativo (GET). Sin estado ni isla de cliente: el
 * navegador construye `/search?q=...` y la página se renderiza en el servidor.
 */
export function SearchForm({
  inputId,
  query = '',
  compact = false,
  className = '',
}: {
  inputId: string;
  query?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <form
      action={SEARCH_PATH}
      method="get"
      role="search"
      className={`flex items-center gap-2 ${compact ? 'w-full sm:w-auto' : 'w-full max-w-xl'} ${className}`}
    >
      <label htmlFor={inputId} className="sr-only">
        Buscar entradas
      </label>
      <input
        id={inputId}
        type="search"
        name="q"
        defaultValue={query}
        maxLength={SEARCH_QUERY_MAX_LENGTH}
        placeholder={compact ? 'Buscar' : 'Buscar por título, tema o contenido'}
        className={
          compact
            ? 'h-8 w-full min-w-0 rounded-full border border-line bg-surface px-3.5 text-[12px] text-ink placeholder:text-muted sm:w-36'
            : 'h-11 w-full min-w-0 rounded-field border border-line bg-surface-raised px-4 text-[15px] text-ink shadow-card placeholder:text-muted'
        }
      />
      <button
        type="submit"
        className={
          compact
            ? 'inline-flex h-8 shrink-0 items-center rounded-full bg-accent px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-accent-strong'
            : 'inline-flex h-11 shrink-0 items-center rounded-field bg-accent px-5 text-[14px] font-semibold text-white transition-colors hover:bg-accent-strong'
        }
      >
        Buscar
      </button>
    </form>
  );
}

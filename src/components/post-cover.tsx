/**
 * Portada de una entrada con un respaldo visual para los documentos anteriores
 * a la regla de portada obligatoria. El contenedor decide el tamaño y el
 * redondeo; la imagen siempre lo cubre sin deformarse.
 *
 * Usa `<img>` en lugar de `next/image`: las portadas son WebP locales ya
 * dimensionados y así el detalle no descarga el runtime de optimización.
 */
export function PostCover({
  src,
  alt,
  preload = false,
  className,
}: {
  src?: string;
  alt: string;
  /** Solo la portada que probablemente sea el LCP de la página. */
  preload?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#e8f1fb] via-[#f1f5ff] to-[#fde9ef] ${
        className ?? ''
      }`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          fetchPriority={preload ? 'high' : undefined}
          loading={preload ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(0,102,204,0.14),transparent_45%),radial-gradient(circle_at_75%_80%,rgba(255,55,95,0.12),transparent_45%)]" />
          <span className="relative text-6xl leading-none font-semibold tracking-[-0.08em] text-accent/20 select-none">
            ε
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Inserta datos estructurados JSON-LD. Se escapa `<` para que un título con
 * `</script>` no pueda cerrar la etiqueta antes de tiempo.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }}
    />
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Render provisional de los bloques de `001`. La unión discriminada con Zod
 * llega en la fase de dominio de contenido; aquí solo se cubren los tipos que
 * ya existen en la semilla.
 */
export function ContentBlocks({ blocks }: { blocks: unknown[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        if (!isRecord(block) || typeof block.text !== 'string') {
          return null;
        }

        const key = `${String(block.type)}-${index}`;

        if (block.type === 'paragraph') {
          return (
            <p key={key} className="text-[1.0625rem] leading-8 text-ink-soft">
              {block.text}
            </p>
          );
        }

        if (block.type === 'heading') {
          return block.level === 3 ? (
            <h3 key={key} className="mt-4 font-serif text-xl tracking-tight">
              {block.text}
            </h3>
          ) : (
            <h2 key={key} className="mt-4 font-serif text-2xl tracking-tight">
              {block.text}
            </h2>
          );
        }

        return null;
      })}
    </>
  );
}

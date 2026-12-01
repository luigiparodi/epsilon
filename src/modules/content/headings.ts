import type { InlineContent } from './rich-blocks';

/**
 * Convierte el texto de un encabezado en un identificador estable: sin
 * diacríticos, en minúsculas y con guiones. Si no queda nada utilizable usa
 * `seccion` para que el ancla siga existiendo.
 */
export function slugifyHeading(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'seccion';
}

export function inlineText(spans: InlineContent): string {
  return spans.map((span) => span.text).join('');
}

/**
 * Generador de identificadores único por documento. El primer encabezado con
 * un texto recibe el id base; los siguientes reciben el sufijo `-2`, `-3`, etc.
 */
export function createHeadingIdGenerator(): (text: string) => string {
  const seen = new Map<string, number>();

  return (text: string) => {
    const base = slugifyHeading(text);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);

    return count === 1 ? base : `${base}-${count}`;
  };
}

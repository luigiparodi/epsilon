/** Protocolos permitidos en enlaces de contenido. */
const SAFE_LINK_PROTOCOLS: ReadonlySet<string> = new Set([
  'http:',
  'https:',
  'mailto:',
  'tel:',
]);

/** Rutas locales o URL absolutas http/https; nunca `javascript:` ni `data:`. */
export function isSafeImageSrc(value: string): boolean {
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Las portadas solo admiten WebP, con o sin parámetros en la URL. */
export function isWebpImageSrc(value: string): boolean {
  if (!isSafeImageSrc(value)) {
    return false;
  }

  const path = value.startsWith('/')
    ? value.split(/[?#]/, 1)[0]
    : new URL(value).pathname;

  return path?.toLowerCase().endsWith('.webp') === true;
}

/** Enlaces relativos, anclas o protocolos seguros. */
export function isSafeLinkHref(value: string): boolean {
  if (value.startsWith('/') || value.startsWith('#')) {
    return !value.startsWith('//');
  }

  try {
    return SAFE_LINK_PROTOCOLS.has(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * Normaliza lo que escribe el editor: conserva rutas y anclas, acepta URL con
 * protocolo seguro y añade `https://` a un dominio suelto. Devuelve `null` si
 * el valor no es seguro.
 */
export function normalizeLinkHref(value: string): string | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }

  if (isSafeLinkHref(trimmed)) {
    return trimmed;
  }

  const withHttps = `https://${trimmed}`;
  return isSafeLinkHref(withHttps) ? withHttps : null;
}

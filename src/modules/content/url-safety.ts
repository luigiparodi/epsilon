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

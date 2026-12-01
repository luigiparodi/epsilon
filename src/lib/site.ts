import { getEnv } from './env';

export const SITE_NAME = 'Epsilon';
export const SITE_AUTHOR = 'Luigi Parodi';
export const SITE_LOCALE = 'es';
export const SITE_DESCRIPTION =
  'Blog personal sobre ingeniería de software, producto y las decisiones que los sostienen.';

/** URL absoluta del sitio, validada por el esquema de entorno. */
export function getSiteUrl(): URL {
  return new URL(getEnv().SITE_URL);
}

export function absoluteUrl(path: string): string {
  return new URL(path, getSiteUrl()).toString();
}

/** Solo producción se indexa; preview, test y desarrollo quedan fuera. */
export function isIndexableEnvironment(): boolean {
  return getEnv().APP_ENV === 'production';
}

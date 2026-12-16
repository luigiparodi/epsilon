import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';
import { absoluteUrl, getSiteUrl } from '@/lib/site';

/**
 * Producción permite indexar el contenido público y bloquea las rutas
 * internas. Cualquier otro entorno bloquea el sitio completo para que las
 * previews de PR no se indexen.
 */
export default function robots(): MetadataRoute.Robots {
  const { APP_ENV } = getEnv();
  const sitemap = absoluteUrl('/sitemap.xml');

  if (APP_ENV !== 'production') {
    return {
      rules: { userAgent: '*', disallow: '/' },
      sitemap,
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api', '/register', '/preview'],
    },
    sitemap,
    host: getSiteUrl().origin,
  };
}

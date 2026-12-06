import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';

/** Preview y desarrollo nunca deben indexarse. */
const isProduction = process.env.APP_ENV === 'production';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  ...(isProduction
    ? []
    : [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  experimental: {
    // Evita una ida y vuelta render-blocking por la hoja global; el CSS es
    // pequeño y el LCP de las rutas con portada depende de ese viaje.
    inlineCss: true,
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

/**
 * Sentry solo en servidor. La subida de mapas de fuente se activa cuando hay
 * `SENTRY_AUTH_TOKEN`; sin él, el build no intenta contactar con Sentry.
 */
export default withSentryConfig(nextConfig, {
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  release: { inject: false },
  widenClientFileUpload: false,
});

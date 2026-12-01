export type AppEnvironment = 'development' | 'test' | 'preview' | 'production';

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  expires: Date;
  priority: 'high';
}

/**
 * `secure` depende del entorno de la aplicación, no de `NODE_ENV`: un `next
 * start` local corre en modo producción sobre HTTP y una cookie `secure`
 * impediría iniciar sesión. Preview y producción de Vercel siempre usan HTTPS.
 */
export function buildSessionCookieOptions(
  expiresAt: Date,
  appEnv: AppEnvironment,
): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: appEnv === 'production' || appEnv === 'preview',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    priority: 'high',
  };
}

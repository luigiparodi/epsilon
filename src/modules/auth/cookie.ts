import { cookies } from 'next/headers';
import { getEnv } from '@/lib/env';
import { buildSessionCookieOptions } from './cookie-options';

export const SESSION_COOKIE = 'epsilon_session';

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function writeSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(
    SESSION_COOKIE,
    token,
    buildSessionCookieOptions(expiresAt, getEnv().APP_ENV),
  );
}

export async function deleteSessionCookie(): Promise<void> {
  (await cookies()).delete({ name: SESSION_COOKIE, path: '/' });
}

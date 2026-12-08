import { getEnv } from '@/lib/env';

export interface TurnstileResult {
  ok: boolean;
  configured: boolean;
}

interface TurnstileResponse {
  success: boolean;
  'error-codes'?: string[];
}

/**
 * Valida el token de Cloudflare Turnstile cuando hay secreto configurado. Sin
 * secreto, el formulario funciona con el honeypot y los límites de frecuencia.
 */
export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string,
): Promise<TurnstileResult> {
  const { TURNSTILE_SECRET_KEY } = getEnv();

  if (!TURNSTILE_SECRET_KEY) {
    return { ok: true, configured: false };
  }

  if (!token) {
    return { ok: false, configured: true };
  }

  try {
    const body = new URLSearchParams({
      secret: TURNSTILE_SECRET_KEY,
      response: token,
    });

    if (remoteIp) {
      body.set('remoteip', remoteIp);
    }

    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5_000),
      },
    );

    if (!response.ok) {
      return { ok: false, configured: true };
    }

    const result = (await response.json()) as TurnstileResponse;
    return { ok: result.success === true, configured: true };
  } catch (error) {
    console.error('No se pudo validar Turnstile.', error);
    return { ok: false, configured: true };
  }
}

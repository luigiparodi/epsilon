import { getEnv } from '@/lib/env';
import { getSiteUrl } from '@/lib/site';

interface VerificationEmail {
  to: string;
  displayName: string;
  token: string;
}

export interface DeliveryResult {
  delivered: boolean;
}

export function buildVerificationUrl(token: string): string {
  const url = new URL('/verify-email', getSiteUrl());
  url.searchParams.set('token', token);
  return url.toString();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Envía el enlace con Resend cuando hay proveedor configurado. Sin proveedor,
 * fuera de producción el enlace se imprime en la consola para que el flujo se
 * pueda probar en local; en producción la configuración es obligatoria.
 */
export async function sendVerificationEmail({
  to,
  displayName,
  token,
}: VerificationEmail): Promise<DeliveryResult> {
  const { RESEND_API_KEY, EMAIL_FROM, APP_ENV } = getEnv();
  const verificationUrl = buildVerificationUrl(token);
  const safeName = escapeHtml(displayName);

  if (!RESEND_API_KEY || !EMAIL_FROM) {
    if (APP_ENV === 'production') {
      console.error('No hay proveedor de correo configurado: no se pudo enviar la verificación.');
      return { delivered: false };
    }

    console.info(`[verificación] Enlace para ${to}: ${verificationUrl}`);
    return { delivered: false };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject: 'Verifica tu correo para comentar en Epsilon',
        text: [
          `Hola ${displayName}:`,
          '',
          'Confirma tu correo para poder comentar en Epsilon:',
          verificationUrl,
          '',
          'El enlace caduca en 24 horas y solo puede usarse una vez.',
        ].join('\n'),
        html: [
          `<p>Hola ${safeName}:</p>`,
          '<p>Confirma tu correo para poder comentar en Epsilon.</p>',
          `<p><a href="${verificationUrl}">Verificar mi correo</a></p>`,
          '<p>El enlace caduca en 24 horas y solo puede usarse una vez.</p>',
        ].join(''),
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      console.error(`Resend rechazó la verificación con estado ${response.status}.`);
      return { delivered: false };
    }

    return { delivered: true };
  } catch (error) {
    console.error('No se pudo enviar el correo de verificación.', error);
    return { delivered: false };
  }
}

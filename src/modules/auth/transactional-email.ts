import { getEnv } from '@/lib/env';

export interface DeliveryResult {
  delivered: boolean;
}

export interface TransactionalEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Emisor común de correo transaccional. Con Resend configurado envía por HTTP;
 * sin proveedor, fuera de producción imprime el contenido en la consola para
 * que los flujos se puedan probar en local. En producción la configuración es
 * obligatoria y un fallo se registra sin romper la operación principal.
 */
export async function sendTransactionalEmail({
  to,
  subject,
  text,
  html,
}: TransactionalEmail): Promise<DeliveryResult> {
  const { RESEND_API_KEY, EMAIL_FROM, APP_ENV } = getEnv();

  if (!RESEND_API_KEY || !EMAIL_FROM) {
    if (APP_ENV === 'production') {
      console.error(`No hay proveedor de correo configurado: no se pudo enviar "${subject}".`);
      return { delivered: false };
    }

    console.info(`[correo] ${subject} para ${to}\n${text}`);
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
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      console.error(`Resend rechazó "${subject}" con estado ${response.status}.`);
      return { delivered: false };
    }

    return { delivered: true };
  } catch (error) {
    console.error(`No se pudo enviar "${subject}".`, error);
    return { delivered: false };
  }
}

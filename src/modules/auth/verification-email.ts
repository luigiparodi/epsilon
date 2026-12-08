import { getSiteUrl } from '@/lib/site';
import {
  escapeHtml,
  sendTransactionalEmail,
  type DeliveryResult,
} from './transactional-email';

export type { DeliveryResult } from './transactional-email';

interface VerificationEmail {
  to: string;
  displayName: string;
  token: string;
}

export function buildVerificationUrl(token: string): string {
  const url = new URL('/verify-email', getSiteUrl());
  url.searchParams.set('token', token);
  return url.toString();
}

/**
 * Envía el enlace de verificación con el emisor común. Sin proveedor, fuera de
 * producción el enlace se imprime en la consola.
 */
export async function sendVerificationEmail({
  to,
  displayName,
  token,
}: VerificationEmail): Promise<DeliveryResult> {
  const verificationUrl = buildVerificationUrl(token);
  const safeName = escapeHtml(displayName);

  return sendTransactionalEmail({
    to,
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
  });
}

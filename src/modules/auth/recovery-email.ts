import { getSiteUrl } from '@/lib/site';
import {
  escapeHtml,
  sendTransactionalEmail,
  type DeliveryResult,
} from './transactional-email';

function buildUrl(pathname: string, token?: string): string {
  const url = new URL(pathname, getSiteUrl());

  if (token) {
    url.searchParams.set('token', token);
  }

  return url.toString();
}

export function buildPasswordResetUrl(token: string): string {
  return buildUrl('/reset-password', token);
}

export function buildEmailChangeUrl(token: string): string {
  return buildUrl('/email-change', token);
}

export async function sendPasswordResetEmail({
  to,
  displayName,
  token,
}: {
  to: string;
  displayName: string;
  token: string;
}): Promise<DeliveryResult> {
  const resetUrl = buildPasswordResetUrl(token);
  const safeName = escapeHtml(displayName);

  return sendTransactionalEmail({
    to,
    subject: 'Restablece tu acceso a Epsilon',
    text: [
      `Hola ${displayName}:`,
      '',
      'Recibimos una solicitud para crear una contraseña nueva en Epsilon:',
      resetUrl,
      '',
      'El enlace caduca en 60 minutos y solo puede usarse una vez.',
      'Si no fuiste tú, ignora este mensaje: tu contraseña actual sigue funcionando.',
    ].join('\n'),
    html: [
      `<p>Hola ${safeName}:</p>`,
      '<p>Recibimos una solicitud para crear una contraseña nueva en Epsilon.</p>',
      `<p><a href="${resetUrl}">Crear una contraseña nueva</a></p>`,
      '<p>El enlace caduca en 60 minutos y solo puede usarse una vez.</p>',
      '<p>Si no fuiste tú, ignora este mensaje: tu contraseña actual sigue funcionando.</p>',
    ].join(''),
  });
}

export async function sendEmailChangeVerificationEmail({
  to,
  displayName,
  token,
}: {
  to: string;
  displayName: string;
  token: string;
}): Promise<DeliveryResult> {
  const changeUrl = buildEmailChangeUrl(token);
  const safeName = escapeHtml(displayName);

  return sendTransactionalEmail({
    to,
    subject: 'Confirma tu nuevo correo en Epsilon',
    text: [
      `Hola ${displayName}:`,
      '',
      'Pide confirmar esta dirección como el correo de tu cuenta en Epsilon:',
      changeUrl,
      '',
      'El enlace caduca en 60 minutos y solo puede usarse una vez.',
      'Hasta que lo confirmes, tu cuenta conserva la dirección anterior.',
    ].join('\n'),
    html: [
      `<p>Hola ${safeName}:</p>`,
      '<p>Pide confirmar esta dirección como el correo de tu cuenta en Epsilon.</p>',
      `<p><a href="${changeUrl}">Confirmar mi correo nuevo</a></p>`,
      '<p>El enlace caduca en 60 minutos y solo puede usarse una vez.</p>',
      '<p>Hasta que lo confirmes, tu cuenta conserva la dirección anterior.</p>',
    ].join(''),
  });
}

export async function sendEmailChangedNotice({
  to,
  displayName,
}: {
  to: string;
  displayName: string;
}): Promise<DeliveryResult> {
  const recoveryUrl = buildUrl('/forgot-password');
  const safeName = escapeHtml(displayName);

  return sendTransactionalEmail({
    to,
    subject: 'Tu correo cambió en Epsilon',
    text: [
      `Hola ${displayName}:`,
      '',
      'El correo de tu cuenta en Epsilon cambió.',
      'Si no fuiste tú, restablece tu acceso ahora:',
      recoveryUrl,
      '',
      'No incluimos la dirección nueva en este mensaje.',
    ].join('\n'),
    html: [
      `<p>Hola ${safeName}:</p>`,
      '<p>El correo de tu cuenta en Epsilon cambió.</p>',
      '<p>Si no fuiste tú, restablece tu acceso ahora:</p>',
      `<p><a href="${recoveryUrl}">Restablecer mi acceso</a></p>`,
      '<p>No incluimos la dirección nueva en este mensaje.</p>',
    ].join(''),
  });
}

export async function sendExistingAccountNotice({
  to,
  displayName,
}: {
  to: string;
  displayName: string;
}): Promise<DeliveryResult> {
  const recoveryUrl = buildUrl('/forgot-password');
  const safeName = escapeHtml(displayName);

  return sendTransactionalEmail({
    to,
    subject: 'Intento de registro con tu correo en Epsilon',
    text: [
      `Hola ${displayName}:`,
      '',
      'Alguien intentó crear una cuenta en Epsilon con este correo, que ya tiene una cuenta.',
      'Si fuiste tú, inicia sesión o restablece tu acceso:',
      recoveryUrl,
      '',
      'Si no fuiste tú, ignora este mensaje. No se creó ninguna cuenta nueva.',
    ].join('\n'),
    html: [
      `<p>Hola ${safeName}:</p>`,
      '<p>Alguien intentó crear una cuenta en Epsilon con este correo, que ya tiene una cuenta.</p>',
      '<p>Si fuiste tú, inicia sesión o restablece tu acceso:</p>',
      `<p><a href="${recoveryUrl}">Restablecer mi acceso</a></p>`,
      '<p>Si no fuiste tú, ignora este mensaje. No se creó ninguna cuenta nueva.</p>',
    ].join(''),
  });
}

import { describe, expect, it } from 'vitest';
import { ACCOUNT_TOKEN_TTL_MS } from '@/modules/auth/account-tokens';
import { buildEmailChangeUrl, buildPasswordResetUrl } from '@/modules/auth/recovery-email';
import { describeUserAgent } from '@/modules/auth/sessions';
import { escapeHtml } from '@/modules/auth/transactional-email';
import { buildVerificationUrl } from '@/modules/auth/verification-email';
import { EMAIL_VERIFICATION_TTL_MS } from '@/modules/auth/verification';

const HOUR_MS = 60 * 60 * 1_000;
const DAY_MS = 24 * HOUR_MS;

describe('tokens de cuenta', () => {
  it('caduca la recuperación y el cambio de correo en 60 minutos', () => {
    expect(ACCOUNT_TOKEN_TTL_MS.password_reset).toBe(HOUR_MS);
    expect(ACCOUNT_TOKEN_TTL_MS.email_change).toBe(HOUR_MS);
  });

  it('conserva las 24 horas de la verificación de correo', () => {
    expect(ACCOUNT_TOKEN_TTL_MS.email_verification).toBe(DAY_MS);
    expect(EMAIL_VERIFICATION_TTL_MS).toBe(DAY_MS);
  });
});

describe('enlaces de correo', () => {
  it('arma URLs absolutas con el token en la consulta', () => {
    const verification = new URL(buildVerificationUrl('token-de-prueba'));
    expect(verification.pathname).toBe('/verify-email');
    expect(verification.searchParams.get('token')).toBe('token-de-prueba');

    const reset = new URL(buildPasswordResetUrl('token-de-prueba'));
    expect(reset.pathname).toBe('/reset-password');
    expect(reset.searchParams.get('token')).toBe('token-de-prueba');

    const change = new URL(buildEmailChangeUrl('token-de-prueba'));
    expect(change.pathname).toBe('/email-change');
    expect(change.searchParams.get('token')).toBe('token-de-prueba');
  });

  it('escapa el HTML de los nombres interpolados', () => {
    expect(escapeHtml('<Ana & "Luis">')).toBe(
      '&lt;Ana &amp; &quot;Luis&quot;&gt;',
    );
  });
});

describe('descripción de sesiones', () => {
  it('etiqueta los navegadores conocidos sin mostrar el agente completo', () => {
    expect(describeUserAgent(undefined)).toBe('Navegador');
    expect(describeUserAgent('Mozilla/5.0 (Windows NT 10.0) Chrome/131.0')).toBe('Chrome');
    expect(describeUserAgent('Mozilla/5.0 (X11) Firefox/133.0')).toBe('Firefox');
    expect(describeUserAgent('Mozilla/5.0 (Macintosh) Version/18.1 Safari/605.1')).toBe('Safari');
    expect(describeUserAgent('Mozilla/5.0 Edg/131.0')).toBe('Microsoft Edge');
    expect(describeUserAgent('Mozilla/5.0 OPR/115.0')).toBe('Opera');
    expect(describeUserAgent('algo-desconocido')).toBe('Navegador');
  });
});

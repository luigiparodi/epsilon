/** Dominios de correo temporal o desechable que no se aceptan en el registro. */
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  '20minutemail.com',
  'anonbox.net',
  'discard.email',
  'dispostable.com',
  'dropmail.me',
  'emailfake.com',
  'emailondeck.com',
  'fakeinbox.com',
  'generator.email',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.net',
  'inboxkitten.com',
  'mail.tm',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mailslurp.com',
  'mintemail.com',
  'mohmal.com',
  'mozmail.com',
  'sharklasers.com',
  'spam4.me',
  'spambog.com',
  'tempail.com',
  'tempinbox.com',
  'temp-mail.org',
  'tempmail.com',
  'tempmail.dev',
  'tempmail.net',
  'tempmailo.com',
  'throwaway.email',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'yopmail.org',
  'zetmail.com',
]);

/** TLD reservados para documentación y pruebas: nunca son correos reales. */
const RESERVED_TLDS = new Set(['test', 'invalid', 'example', 'localhost']);

export const DOMAIN_ERROR =
  'Usa un correo personal: no aceptamos dominios temporales ni de prueba.';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf('@');

  if (at <= 0 || at === email.length - 1) {
    return null;
  }

  return email.slice(at + 1).toLowerCase();
}

function isDisposable(domain: string): boolean {
  for (const blocked of DISPOSABLE_DOMAINS) {
    if (domain === blocked || domain.endsWith(`.${blocked}`)) {
      return true;
    }
  }

  return false;
}

/**
 * Validación del dominio más allá del formato: exige un dominio con al menos
 * dos etiquetas, sin caracteres raros, y rechaza servicios desechables.
 * Los dominios internacionalizados solo pasan si vienen en punycode (`xn--`).
 */
export function isAllowedEmailDomain(email: string): boolean {
  const domain = emailDomain(email);

  if (!domain || domain.length > 253) {
    return false;
  }

  const labels = domain.split('.');

  if (labels.length < 2) {
    return false;
  }

  const validLabel = (label: string) =>
    label.length > 0 &&
    label.length <= 63 &&
    /^[a-z0-9-]+$/.test(label) &&
    !label.startsWith('-') &&
    !label.endsWith('-');

  if (!labels.every(validLabel)) {
    return false;
  }

  const tld = labels.at(-1) ?? '';

  if (tld.length < 2 || /^\d+$/.test(tld) || RESERVED_TLDS.has(tld)) {
    return false;
  }

  return !isDisposable(domain);
}

import { describe, expect, it } from 'vitest';
import {
  emailDomain,
  isAllowedEmailDomain,
  normalizeEmail,
} from '@/modules/auth/email';

describe('validación de correos', () => {
  it('normaliza espacios y mayúsculas', () => {
    expect(normalizeEmail('  Persona@Ejemplo.COM ')).toBe('persona@ejemplo.com');
  });

  it('extrae el dominio después de la última arroba', () => {
    expect(emailDomain('persona@mail.ejemplo.com')).toBe('mail.ejemplo.com');
    expect(emailDomain('sin-arroba')).toBeNull();
    expect(emailDomain('@ejemplo.com')).toBeNull();
    expect(emailDomain('persona@')).toBeNull();
  });

  it('acepta dominios comunes, subdominios y etiquetas en el usuario', () => {
    for (const email of [
      'persona@gmail.com',
      'persona@mail.empresa.com.ar',
      'persona+etiqueta@proton.me',
      'persona@xn--espaa-rta.es',
    ]) {
      expect(isAllowedEmailDomain(email), email).toBe(true);
    }
  });

  it('rechaza servicios de correo desechable y sus subdominios', () => {
    for (const email of [
      'persona@mailinator.com',
      'persona@sub.mailinator.com',
      'persona@yopmail.fr',
      'persona@guerrillamail.com',
      'persona@temp-mail.org',
    ]) {
      expect(isAllowedEmailDomain(email), email).toBe(false);
    }
  });

  it('rechaza TLD reservados y dominios sin punto', () => {
    for (const email of ['persona@correo.test', 'persona@correo.invalid', 'persona@localhost']) {
      expect(isAllowedEmailDomain(email), email).toBe(false);
    }
  });

  it('rechaza etiquetas mal formadas y TLD numéricos', () => {
    for (const email of [
      'persona@-malo.com',
      'persona@malo-.com',
      'persona@dominio..com',
      'persona@dominio.123',
      'persona@dominio.c',
      'persona@[127.0.0.1]',
    ]) {
      expect(isAllowedEmailDomain(email), email).toBe(false);
    }
  });
});

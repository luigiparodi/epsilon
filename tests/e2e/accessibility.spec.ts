import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createMember, withDb } from './db.ts';
import { loginFromModal } from './support.ts';

const PAGES = [
  { name: 'portada', path: '/' },
  { name: 'listado', path: '/blog' },
  { name: 'detalle', path: '/blog/bienvenida-a-epsilon' },
  { name: 'sobre', path: '/about' },
  { name: 'cuenta', path: '/account' },
  { name: 'cuenta eliminada', path: '/account/deleted' },
  { name: 'verificar', path: '/verify-email' },
  { name: 'recuperar', path: '/forgot-password' },
  { name: 'nueva contraseña sin token', path: '/reset-password' },
  { name: 'cambio de correo sin token', path: '/email-change' },
  { name: 'login', path: '/admin/login' },
] as const;

async function expectNoBlockingViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(
    blocking.map((violation) => `${violation.id}: ${violation.help}`),
    'violaciones graves de axe',
  ).toEqual([]);
}

for (const target of PAGES) {
  test(`${target.name}: sin violaciones graves de accesibilidad`, async ({ page }) => {
    await page.goto(target.path);
    await expect(page.getByRole('main')).toBeVisible();
    await expectNoBlockingViolations(page);
  });
}

test('cuenta autenticada: correo, sesiones y baja sin violaciones graves', async ({ page }) => {
  const member = await withDb((db) => createMember(db));

  await page.goto('/account');
  await loginFromModal(page, member.email, member.password);

  for (const path of ['/account/email', '/account/security', '/account/delete']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await expectNoBlockingViolations(page);
  }
});

test('modal de acceso: sin violaciones graves de accesibilidad', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ingresar' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(
    blocking.map((violation) => `${violation.id}: ${violation.help}`),
    'violaciones graves de axe',
  ).toEqual([]);
});

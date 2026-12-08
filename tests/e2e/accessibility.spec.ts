import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = [
  { name: 'portada', path: '/' },
  { name: 'listado', path: '/blog' },
  { name: 'detalle', path: '/blog/bienvenida-a-epsilon' },
  { name: 'sobre', path: '/about' },
  { name: 'cuenta', path: '/account' },
  { name: 'verificar', path: '/verify-email' },
  { name: 'login', path: '/admin/login' },
] as const;

for (const target of PAGES) {
  test(`${target.name}: sin violaciones graves de accesibilidad`, async ({ page }) => {
    await page.goto(target.path);
    await expect(page.getByRole('main')).toBeVisible();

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
}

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

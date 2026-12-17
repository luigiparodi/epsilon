import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createMember, withDb } from './db.ts';
import { loginFromModal } from './support.ts';

const PAGES = [
  { name: 'portada', path: '/' },
  { name: 'listado', path: '/blog' },
  { name: 'detalle', path: '/blog/bienvenida-a-epsilon' },
  { name: 'detalle con serie', path: '/blog/construir-epsilon-el-problema' },
  { name: 'etiqueta', path: '/tags/arquitectura' },
  { name: 'serie', path: '/series/construir-epsilon' },
  { name: 'búsqueda', path: '/search?q=taxonomia' },
  { name: 'portafolio', path: '/work' },
  { name: 'caso de estudio', path: '/work/rediseno-del-panel-editorial' },
  { name: 'sobre', path: '/about' },
  { name: 'cuenta', path: '/account' },
  { name: 'cuenta eliminada', path: '/account/deleted' },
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

test('cuenta autenticada: sesiones y baja sin violaciones graves', async ({ page }) => {
  const member = await withDb((db) => createMember(db));

  await page.goto('/account');
  await loginFromModal(page, member.email, member.password);

  for (const path of ['/account/security', '/account/delete']) {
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

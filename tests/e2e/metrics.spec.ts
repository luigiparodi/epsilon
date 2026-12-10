import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login } from './support.ts';

test('el panel de métricas muestra los gráficos y su resumen accesible', async ({ page }) => {
  await login(page);

  await page.getByRole('link', { name: 'Métricas', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/metrics$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Métricas' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Publicaciones por mes' }),
  ).toBeVisible();

  // Recharts se carga en el cliente; el esqueleto no cuenta como gráfico.
  await expect(page.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });

  // Cada gráfico publica sus datos en una tabla solo para lectores de pantalla.
  await expect(page.getByRole('table').first()).toBeAttached();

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

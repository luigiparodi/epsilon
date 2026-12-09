import { expect, test } from '@playwright/test';
import { createMember, withDb } from './db.ts';
import { loginFromModal } from './support.ts';

test.describe('seguridad de sesiones', () => {
  test('sin sesión pide entrar antes de revisar las sesiones', async ({ page }) => {
    await page.goto('/account/security');

    await expect(page.getByRole('heading', { name: 'Entra para continuar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();
  });

  test('cierra las demás sesiones y deja viva la actual', async ({ page, browser }) => {
    const member = await withDb((db) => createMember(db));

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    const otherContext = await browser.newContext();
    const otherPage = await otherContext.newPage();
    await otherPage.goto('/account');
    await loginFromModal(otherPage, member.email, member.password);

    await page.goto('/account/security');
    await expect(page.getByText('Este dispositivo')).toBeVisible();
    await expect(page.getByText(/No hay otras sesiones/)).toHaveCount(0);

    await page.getByRole('button', { name: 'Cerrar las demás sesiones' }).click();
    await expect(page.getByText('Cerramos 1 sesión.')).toBeVisible();

    await otherPage.goto('/account');
    await expect(otherPage.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();

    await page.goto('/account');
    await expect(page.getByRole('heading', { name: /Hola, Miembro/ })).toBeVisible();

    await otherContext.close();
  });

  test('cierra todas las sesiones y vuelve a la invitación', async ({ page }) => {
    const member = await withDb((db) => createMember(db));

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    await page.goto('/account/security');
    await page.getByRole('button', { name: 'Cerrar todas las sesiones' }).click();

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();

    await page.goto('/account/security');
    await expect(page.getByRole('heading', { name: 'Entra para continuar' })).toBeVisible();
  });

  test('cambia la contraseña desde la cuenta y permite entrar con la nueva', async ({
    page,
    browser,
  }) => {
    const member = await withDb((db) => createMember(db));
    const newPassword = 'clave-nueva-del-miembro-2026';

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    await page.goto('/account/security');
    await page.getByLabel('Contraseña actual', { exact: true }).fill(member.password);
    await page.getByLabel('Contraseña nueva', { exact: true }).fill(newPassword);
    await page.getByLabel('Repetir contraseña nueva', { exact: true }).fill(newPassword);
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click();

    await expect(page).toHaveURL(/\/account\/security\?cambiada=1$/);
    await expect(page.getByText(/Contraseña actualizada/)).toBeVisible();

    const otherContext = await browser.newContext();
    const otherPage = await otherContext.newPage();
    await otherPage.goto('/account');
    await loginFromModal(otherPage, member.email, newPassword);
    await expect(otherPage.getByRole('heading', { name: /Hola, Miembro/ })).toBeVisible();
    await otherContext.close();
  });
});

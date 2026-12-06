import { expect, test } from '@playwright/test';
import { E2E_ADMIN_EMAIL, E2E_NEW_PASSWORD } from './config.ts';

test.describe('modal de acceso', () => {
  test('abre desde la portada, cambia a registro y se cierra con Escape', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Ingresar' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleName('Entrar a Epsilon');
    await expect(dialog.getByLabel('Correo', { exact: true })).toBeFocused();
    // El modal no cambia la URL ni navega a una página de acceso.
    await expect(page).toHaveURL(/\/$/);

    const tabs = dialog.getByRole('group', { name: 'Tipo de acceso' });
    await tabs.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(dialog).toHaveAccessibleName('Crear cuenta');
    await expect(dialog.getByLabel('Nombre', { exact: true })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ingresar' })).toBeFocused();
  });

  test('el administrador entra desde el modal y llega al panel', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ingresar' }).click();

    const dialog = page.getByRole('dialog');
    const form = dialog.locator('form');

    await form.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
    await form.getByLabel('Contraseña', { exact: true }).fill(E2E_NEW_PASSWORD);
    await form.getByRole('button', { name: 'Entrar' }).click();

    await page.waitForURL(/\/admin$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';
import { createMember, withDb } from './db.ts';
import { login, loginFromModal } from './support.ts';

test.describe('eliminación de cuenta', () => {
  test('la cuenta administradora no puede darse de baja por autoservicio', async ({ page }) => {
    await login(page);
    await page.goto('/account/delete');

    await expect(
      page.getByText('La cuenta administradora no puede eliminarse por autoservicio.'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Eliminar mi cuenta definitivamente' }),
    ).toHaveCount(0);
  });

  test('un miembro confirma la baja, pierde el acceso y ve la página final', async ({ page }) => {
    const member = await withDb((db) => createMember(db));

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    await page.goto('/account/delete');
    await page.getByLabel('Contraseña actual', { exact: true }).fill(member.password);
    await page.getByLabel(/Escribe ELIMINAR para confirmar/).fill('ELIMINAR');
    await page.getByRole('button', { name: 'Eliminar mi cuenta definitivamente' }).click();

    await expect(page).toHaveURL(/\/account\/deleted$/);
    await expect(page.getByRole('heading', { name: 'Tu cuenta se eliminó' })).toBeVisible();

    await page.goto('/account');
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Ingresar' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Correo', { exact: true }).fill(member.email);
    await dialog.getByLabel('Contraseña', { exact: true }).fill(member.password);
    await dialog.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(
      dialog.getByText('Correo o contraseña incorrectos.', { exact: true }),
    ).toBeVisible();
  });

  test('una frase de confirmación distinta no elimina la cuenta', async ({ page }) => {
    const member = await withDb((db) => createMember(db));

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    await page.goto('/account/delete');
    await page.getByLabel('Contraseña actual', { exact: true }).fill(member.password);
    await page.getByLabel(/Escribe ELIMINAR para confirmar/).fill('BORRAR');
    await page.getByRole('button', { name: 'Eliminar mi cuenta definitivamente' }).click();

    await expect(page.getByText('Escribe ELIMINAR para confirmar la baja.')).toBeVisible();
    await page.goto('/account');
    await expect(page.getByRole('heading', { name: /Hola, Miembro/ })).toBeVisible();
  });
});

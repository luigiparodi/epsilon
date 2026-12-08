import { expect, test } from '@playwright/test';
import { createMember, seedToken, withDb } from './db.ts';
import { loginFromModal } from './support.ts';

test.describe('recuperación de acceso', () => {
  test('la solicitud responde igual exista o no la cuenta', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByLabel('Correo', { exact: true }).fill('nadie@epsilon.test');
    await page.getByRole('button', { name: 'Enviar enlace' }).click();

    await expect(
      page.getByText(/Si ese correo tiene una cuenta, te enviamos un enlace/),
    ).toBeVisible();

    await page.getByLabel('Correo', { exact: true }).fill('miembro@epsilon.test');
    await page.getByRole('button', { name: 'Enviar enlace' }).click();

    await expect(
      page.getByText(/Si ese correo tiene una cuenta, te enviamos un enlace/),
    ).toBeVisible();
  });

  test('un token inválido no permite cambiar la contraseña', async ({ page }) => {
    await page.goto('/reset-password?token=token-de-prueba-con-forma-valida-1234');
    await page.getByLabel('Nueva contraseña', { exact: true }).fill('clave-nueva-2026');
    await page.getByLabel('Repite la contraseña', { exact: true }).fill('clave-nueva-2026');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();

    await expect(page.getByText('El enlace no es válido.', { exact: false })).toBeVisible();
  });

  test('un enlace sembrado deja una sesión nueva y la contraseña anterior deja de servir', async ({
    page,
  }) => {
    const member = await withDb((db) => createMember(db));
    const token = await withDb((db) => seedToken(db, member.id, 'password_reset'));

    await page.goto(`/reset-password?token=${token}`);
    await page.getByLabel('Nueva contraseña', { exact: true }).fill('clave-recuperada-2026');
    await page.getByLabel('Repite la contraseña', { exact: true }).fill('clave-recuperada-2026');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();

    await expect(page).toHaveURL(/\/account\?restablecido=1$/);
    await expect(page.getByText('Contraseña actualizada.', { exact: false })).toBeVisible();

    await page.goto('/account');
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();

    await page.goto('/account');
    await page.getByRole('button', { name: 'Ingresar' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Correo', { exact: true }).fill(member.email);
    await dialog.getByLabel('Contraseña', { exact: true }).fill(member.password);
    await dialog.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(
      dialog.getByText('Correo o contraseña incorrectos.', { exact: true }),
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await loginFromModal(page, member.email, 'clave-recuperada-2026');
    await expect(page.getByRole('heading', { name: /Hola, Miembro/ })).toBeVisible();
  });
});

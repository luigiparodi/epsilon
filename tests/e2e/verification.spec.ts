import { expect, test } from '@playwright/test';

test.describe('verificación de correo', () => {
  test('el enlace pide confirmación y no consume el token al abrirlo', async ({ page }) => {
    const token = 'token-de-prueba-con-forma-valida-1234';

    await page.goto(`/verify-email?token=${token}`);
    await expect(page.getByRole('heading', { name: 'Confirma tu correo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar mi correo' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Confirmar mi correo' })).toBeVisible();
  });

  test('un token inválido confirma el error sin revelar detalles', async ({ page }) => {
    const token = 'token-de-prueba-con-forma-valida-1234';

    await page.goto(`/verify-email?token=${token}`);
    await page.getByRole('button', { name: 'Confirmar mi correo' }).click();

    await expect(page).toHaveURL(/\/verify-email\?estado=invalid$/);
    await expect(
      page.getByText('El enlace no es válido. Pide uno nuevo desde tu cuenta.'),
    ).toBeVisible();
  });

  test('sin token ofrece volver a la cuenta o iniciar sesión', async ({ page }) => {
    await page.goto('/verify-email');

    await expect(
      page.getByRole('heading', { name: 'No pudimos verificar el correo' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inicia sesión' })).toBeVisible();
  });
});

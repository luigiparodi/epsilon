import { expect, test } from '@playwright/test';
import {
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  E2E_NEW_PASSWORD,
} from './config.ts';

/**
 * El proyecto `setup` se ejecuta una sola vez antes que el resto de la suite.
 * Aquí se completa el cambio obligatorio de la contraseña inicial, de modo que
 * las demás pruebas puedan iniciar sesión con una credencial estable sin
 * depender del orden en que se ejecuten.
 */
test('el primer acceso obliga a cambiar la contraseña y deja la cuenta lista', async ({
  page,
}) => {
  await page.goto('/admin/login');
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(E2E_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(/\/admin(\/change-password)?$/);

  // Si un reintento encuentra la contraseña ya cambiada, la cuenta está lista.
  if (!/\/admin\/change-password$/.test(page.url())) {
    return;
  }

  await expect(page.getByText('Estás usando la contraseña inicial.')).toBeVisible();

  const cookie = (await page.context().cookies()).find((item) => item.name === 'epsilon_session');

  expect(cookie, 'la cookie de sesión debe existir').toBeTruthy();
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
  expect(cookie?.secure).toBe(false);
  expect(cookie?.path).toBe('/');

  const remainingDays = ((cookie?.expires ?? 0) * 1000 - Date.now()) / (24 * 60 * 60 * 1_000);
  expect(remainingDays).toBeGreaterThan(29);
  expect(remainingDays).toBeLessThanOrEqual(30);

  // El panel sigue bloqueado hasta completar el cambio.
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/change-password$/);

  await page.getByLabel('Contraseña actual', { exact: true }).fill(E2E_ADMIN_PASSWORD);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill(E2E_NEW_PASSWORD);
  await page.getByLabel('Repetir contraseña nueva', { exact: true }).fill(E2E_NEW_PASSWORD);
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();

  await expect(page).toHaveURL(/\/admin\?cambiada=1$/);
  await expect(page.getByText('Contraseña actualizada.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Luigi.' })).toBeVisible();

  // Al cerrar sesión, el panel vuelve a ocultarse y vuelve al acceso.
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);

  const afterLogout = await page.goto('/admin');
  expect(afterLogout?.status()).toBe(404);

  // La contraseña nueva es la que ahora funciona.
  await page.goto('/admin/login');
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(E2E_NEW_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Luigi.' })).toBeVisible();
});

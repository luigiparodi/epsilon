import { expect, test } from '@playwright/test';
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, E2E_NEW_PASSWORD } from './config.ts';

test.describe.configure({ mode: 'serial', retries: 0 });

async function fillLogin(page: import('@playwright/test').Page, password: string) {
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('el área interna responde 404 sin sesión', async ({ page }) => {
  const response = await page.goto('/admin');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
});

test('el listado editorial también responde 404 sin sesión', async ({ page }) => {
  const response = await page.goto('/admin/posts');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
});

test('las credenciales incorrectas no revelan si la cuenta existe', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, 'clave-que-no-es');
  await expect(page.getByText('Correo o contraseña incorrectos.', { exact: true })).toBeVisible();

  await page.getByLabel('Correo', { exact: true }).fill('nadie@epsilon.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('clave-que-no-es');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Correo o contraseña incorrectos.', { exact: true })).toBeVisible();
});

test('el primer acceso obliga a cambiar la contraseña y luego habilita el panel', async ({
  page,
}) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_ADMIN_PASSWORD);

  await expect(page).toHaveURL(/\/admin\/change-password$/);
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
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Luigi.' })).toBeVisible();
});

test('el listado editorial muestra estados, filtros y la ficha de la entrada', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);

  await page.getByRole('link', { name: 'Entradas', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Entradas' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Bienvenida a Epsilon' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Borrador de ejemplo' })).toBeVisible();
  await expect(page.getByText('Publicada', { exact: true })).toBeVisible();

  const statusFilters = page.getByRole('navigation', { name: 'Filtrar por estado' });
  const typeFilters = page.getByRole('navigation', { name: 'Filtrar por tipo' });

  await statusFilters.getByRole('link', { name: /^Borrador/ }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?status=draft$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Borrador de ejemplo' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Bienvenida a Epsilon' })).toHaveCount(0);

  await statusFilters.getByRole('link', { name: /^Todas/ }).click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
  await typeFilters.getByRole('link', { name: 'Análisis', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?type=deep_dive$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Arquitectura de la plataforma' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Bienvenida a Epsilon' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Abrir' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Editar entrada' })).toBeVisible();
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    'Arquitectura de la plataforma',
  );
  await expect(page.getByText('Ver JSON de bloques')).toBeVisible();
});

test('crea una entrada y guarda sus metadatos con validación por campo', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/posts/new');
  await expect(page.getByRole('heading', { level: 1, name: 'Nueva entrada' })).toBeVisible();

  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page.getByText('Escribe un título.')).toBeVisible();
  await expect(page.getByText('Escribe un resumen.')).toBeVisible();

  await page.getByLabel('Título', { exact: true }).fill('Entrada de prueba');
  await page
    .getByLabel('Resumen', { exact: true })
    .fill('Un resumen breve para la entrada de prueba.');
  await page.getByLabel('Tipo de entrada', { exact: true }).selectOption('deep_dive');

  await expect(page.getByLabel('Slug', { exact: true })).toHaveValue('entrada-de-prueba');

  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
  await expect(page.getByText('Entrada creada como borrador.')).toBeVisible();
  await expect(page.getByText('Borrador', { exact: true })).toBeVisible();

  await page.getByLabel('Título', { exact: true }).fill('Entrada de prueba editada');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/edit\?guardada=1$/);
  await expect(page.getByText('Metadatos guardados.')).toBeVisible();
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    'Entrada de prueba editada',
  );
});

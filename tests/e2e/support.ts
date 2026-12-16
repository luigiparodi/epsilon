import { expect, type Page } from '@playwright/test';
import { E2E_ADMIN_EMAIL, E2E_NEW_PASSWORD } from './config.ts';

/** Portada WebP de prueba incluida en `public/images/covers`. */
export const E2E_COVER = '/images/covers/epsilon.webp';

/**
 * Entradas que la semilla crea siempre. La suite las usa como datos estables y
 * no depende de lo que otras pruebas hayan creado.
 */
export const SEEDED_POSTS = {
  welcome: { slug: 'bienvenida-a-epsilon', title: 'Bienvenida a Epsilon' },
  caseStudy: {
    slug: 'rediseno-del-panel-editorial',
    title: 'Rediseño del panel editorial',
  },
  scheduled: { slug: 'arquitectura-de-la-plataforma', title: 'Arquitectura de la plataforma' },
  draft: { slug: 'borrador-de-ejemplo', title: 'Borrador de ejemplo' },
  archived: { slug: 'entrada-archivada', title: 'Entrada archivada' },
} as const;

/**
 * Inicia sesión con la contraseña que deja el proyecto `setup`. Cada prueba
 * parte de una sesión limpia y no depende de que otra se haya ejecutado antes.
 */
export async function login(page: Page, password: string = E2E_NEW_PASSWORD): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/**
 * Inicia sesión desde el modal público. Se usa en las cuentas sembradas de las
 * pruebas de sesiones y baja.
 */
export async function loginFromModal(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.getByRole('button', { name: 'Ingresar' }).first().click();
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Correo', { exact: true }).fill(email);
  await dialog.getByLabel('Contraseña', { exact: true }).fill(password);
  await dialog.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

/** Crea un borrador por la interfaz y devuelve la ruta de su ficha de edición. */export async function createDraft(
  page: Page,
  { title, excerpt }: { title: string; excerpt: string },
): Promise<string> {
  await page.goto('/admin/posts/new');
  await page.getByLabel('Título', { exact: true }).fill(title);
  await page.getByLabel('Resumen', { exact: true }).fill(excerpt);
  await page.getByLabel('Portada', { exact: true }).fill(E2E_COVER);
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);

  return new URL(page.url()).pathname;
}

/**
 * Elimina un borrador desde su ficha para que la prueba no deje datos que
 * cambien el resultado de las siguientes.
 */
export async function deleteDraft(page: Page, editPath: string, slug: string): Promise<void> {
  await page.goto(editPath);
  await page.getByText('Quiero eliminar este borrador').click();
  await page.getByRole('button', { name: 'Eliminar definitivamente' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/posts\\?eliminada=${slug}$`));
}

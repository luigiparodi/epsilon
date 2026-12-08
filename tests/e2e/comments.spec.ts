import { expect, test, type Page } from '@playwright/test';
import {
  E2E_MEMBER_EMAIL,
  E2E_MEMBER_PASSWORD,
  E2E_NEW_PASSWORD,
} from './config.ts';
import { login, SEEDED_POSTS } from './support.ts';

const POST_PATH = `/blog/${SEEDED_POSTS.welcome.slug}`;
const commentsSection = (page: Page) =>
  page.locator('section[aria-labelledby="comments-title"]');

async function loginMemberFromModal(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Ingresar' }).first().click();
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Correo', { exact: true }).fill(E2E_MEMBER_EMAIL);
  await dialog.getByLabel('Contraseña', { exact: true }).fill(E2E_MEMBER_PASSWORD);
  await dialog.locator('form').getByRole('button', { name: 'Entrar', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${POST_PATH.replaceAll('/', '\\/')}$`));
}

async function postComment(page: Page, text: string): Promise<string> {
  await expect(page.getByLabel('Tu comentario')).toBeVisible();
  await page.getByLabel('Tu comentario').fill(text);
  await page.getByRole('button', { name: 'Publicar comentario' }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible();

  const article = page.locator('article[id^="comment-"]').filter({ hasText: text }).first();
  const id = await article.getAttribute('id');
  expect(id).toBeTruthy();
  return id as string;
}

test.describe('comentarios', () => {
  test('un visitante ve la invitación y el modal de acceso', async ({ page }) => {
    await page.goto(POST_PATH);

    const section = commentsSection(page);
    await expect(section.getByRole('heading', { name: 'Comentarios' })).toBeVisible();
    await expect(section.getByText('Únete a la conversación')).toBeVisible();

    await section.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Entrar a Epsilon');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('un miembro entra desde la nota, comenta, responde, edita y elimina', async ({ page }) => {
    await page.goto(POST_PATH);
    await loginMemberFromModal(page);

    const stamp = Date.now().toString();
    const text = `Comentario de prueba ${stamp}`;
    const replyText = `Respuesta de prueba ${stamp}`;
    const editedText = `Comentario editado ${stamp}`;

    const id = await postComment(page, text);
    const article = page.locator(`#${id}`);

    await article.getByRole('button', { name: 'Responder' }).click();
    await article.getByLabel('Tu respuesta').fill(replyText);
    await article.getByRole('button', { name: 'Responder', exact: true }).click();
    await expect(article.getByText(replyText, { exact: true })).toBeVisible();

    await article.getByRole('button', { name: 'Editar' }).first().click();
    await article.getByLabel('Editar comentario').first().fill(editedText);
    await article.getByRole('button', { name: 'Guardar' }).first().click();
    await expect(
      page.locator(`#${id}`).getByText(editedText, { exact: true }),
    ).toBeVisible();
    await expect(page.locator(`#${id}`).getByText('· editado', { exact: true })).toBeVisible();

    await page.locator(`#${id}`).getByRole('button', { name: 'Eliminar' }).first().click();
    await page.locator(`#${id}`).getByRole('button', { name: 'Sí, eliminar' }).first().click();
    await expect(
      page.locator(`#${id}`).getByText('Comentario eliminado.'),
    ).toBeVisible();
    await expect(page.getByText(replyText, { exact: true })).toBeVisible();
  });

  test('la cuenta recién creada pide verificar el correo antes de comentar', async ({ page }) => {
    await page.goto(POST_PATH);
    await page.getByRole('button', { name: 'Ingresar' }).first().click();

    const dialog = page.getByRole('dialog');
    await dialog
      .getByRole('group', { name: 'Tipo de acceso' })
      .getByRole('button', { name: 'Crear cuenta' })
      .click();

    const stamp = Date.now().toString();
    await dialog.getByLabel('Nombre', { exact: true }).fill(`Nuevo ${stamp.slice(-5)}`);
    await dialog
      .getByLabel('Correo', { exact: true })
      .fill(`nuevo-${stamp}@example.com`);
    await dialog.getByLabel('Contraseña', { exact: true }).fill('clave-nueva-2026');
    await dialog.getByLabel('Repetir contraseña', { exact: true }).fill('clave-nueva-2026');
    await dialog.locator('form').getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(dialog.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
    await expect(dialog.getByText(/Si la dirección puede registrarse/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Continuar' }).click();
    await expect(dialog).toHaveCount(0);

    // El registro no abre sesión: hay que entrar con las credenciales nuevas.
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Ingresar' }).first().click();
    await dialog.getByLabel('Correo', { exact: true }).fill(`nuevo-${stamp}@example.com`);
    await dialog.getByLabel('Contraseña', { exact: true }).fill('clave-nueva-2026');
    await dialog.locator('form').getByRole('button', { name: 'Entrar' }).click();
    await expect(dialog).toHaveCount(0);

    await expect(
      commentsSection(page).getByText('Verifica tu correo para comentar'),
    ).toBeVisible();
    await expect(page.getByLabel('Tu comentario')).toHaveCount(0);
  });

  test('el administrador oculta un comentario desde el panel', async ({ page }) => {
    await page.goto(POST_PATH);
    await loginMemberFromModal(page);

    const text = `Comentario para moderar ${Date.now()}`;
    await postComment(page, text);

    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
    await login(page, E2E_NEW_PASSWORD);

    await page.goto('/admin/comments?estado=visible');
    const card = page.locator('li').filter({ hasText: text }).first();
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: 'Ocultar' }).click();
    await expect(page.getByText(text, { exact: true })).toHaveCount(0);

    await page.goto(POST_PATH);
    await expect(page.getByText(text, { exact: true })).toHaveCount(0);
  });
});

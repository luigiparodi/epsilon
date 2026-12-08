import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createMember, seedToken, withDb } from './db.ts';
import { loginFromModal } from './support.ts';

test.describe('cambio de correo', () => {
  test('sin sesión pide entrar antes de cambiar el correo', async ({ page }) => {
    await page.goto('/account/email');

    await expect(page.getByRole('heading', { name: 'Entra para continuar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();
  });

  test('rechaza una contraseña incorrecta sin revelar datos de la cuenta', async ({ page }) => {
    const member = await withDb((db) => createMember(db));

    await page.goto('/account');
    await loginFromModal(page, member.email, member.password);

    await page.goto('/account/email');
    await page
      .getByLabel('Correo nuevo', { exact: true })
      .fill(`nueva-${randomUUID()}@example.com`);
    await page.getByLabel('Contraseña actual', { exact: true }).fill('clave-que-no-es');
    await page.getByRole('button', { name: 'Enviar enlace de confirmación' }).click();

    await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
  });

  test('el enlace sembrado cambia el correo y permite entrar con la dirección nueva', async ({
    page,
  }) => {
    const member = await withDb((db) => createMember(db));
    const nextEmail = `cambiada-${randomUUID()}@example.com`;
    const token = await withDb((db) =>
      seedToken(db, member.id, 'email_change', { email: nextEmail }),
    );

    await page.goto(`/email-change?token=${token}`);
    await page.getByRole('button', { name: 'Confirmar mi correo nuevo' }).click();

    await expect(page.getByText('Tu correo cambió.', { exact: false })).toBeVisible();

    await page.goto('/account');
    await loginFromModal(page, nextEmail, member.password);
    await page.goto('/account/email');
    await expect(page.getByText(nextEmail, { exact: true })).toBeVisible();

    await page.goto('/account');
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: 'Ingresar' }).first()).toBeVisible();
  });
});

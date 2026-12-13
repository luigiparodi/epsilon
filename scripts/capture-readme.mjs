#!/usr/bin/env node
/**
 * Captura las imágenes del README desde un build de producción.
 *
 * Uso:
 *   npm run build
 *   npm run start -- --port 3200
 *   npm run screenshots
 *
 * Requiere ADMIN_EMAIL y ADMIN_PASSWORD para las pantallas del panel.
 * Los PNG se convierten a WebP y se descartan.
 */
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE_URL = process.env.README_BASE_URL ?? 'http://127.0.0.1:3200';
const OUTPUT_DIR = path.join('docs', 'screenshots');
const DESKTOP = { width: 1440, height: 900 };

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

async function capture(page, name, { fullPage = false } = {}) {
  const png = path.join(OUTPUT_DIR, `${name}.png`);
  await page.screenshot({ path: png, fullPage, animations: 'disabled' });

  const webp = path.join(OUTPUT_DIR, `${name}.webp`);
  await sharp(png)
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 82, effort: 6 })
    .toFile(webp);

  await rm(png, { force: true });
  console.log(`${name}.webp`);
}

async function hideAdminEmail(page) {
  // El correo del administrador no debe aparecer en una captura pública.
  await page.evaluate(() => {
    for (const element of document.querySelectorAll('nav span[aria-hidden]')) {
      if (element.textContent?.includes('@')) {
        element.remove();
      }
    }
  });
}

async function login(page) {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Faltan ADMIN_EMAIL o ADMIN_PASSWORD en el entorno.');
  }

  await page.goto(`${BASE_URL}/admin/login`);
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/admin', { timeout: 30_000 });
  await settle(page);
  await hideAdminEmail(page);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  const browser = await chromium.launch();

  try {
    const desktop = await browser.newContext({
      viewport: DESKTOP,
      deviceScaleFactor: 2,
      locale: 'es-PE',
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });
    const page = await desktop.newPage();

    await page.goto(`${BASE_URL}/`);
    await settle(page);
    await capture(page, 'home');

    await login(page);
    await capture(page, 'admin');

    await page.goto(`${BASE_URL}/admin/metrics`);
    await page.waitForSelector('svg.recharts-surface', { timeout: 30_000 });
    await settle(page);
    await page.waitForTimeout(1_000);
    await hideAdminEmail(page);
    await capture(page, 'metrics');

    await desktop.close();
  } finally {
    await browser.close();
  }
}

await main();

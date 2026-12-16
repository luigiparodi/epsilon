import { expect, test } from '@playwright/test';

const WELCOME_PATH = '/blog/bienvenida-a-epsilon';

test.describe('portada', () => {
  test('presenta el sitio y destaca la nota publicada', async ({ page }) => {
    const response = await page.goto('/');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Software, producto y las decisiones que los sostienen.',
      }),
    ).toBeVisible();
    // Otra prueba puede cambiar la marca de portada en paralelo; la entrada
    // aparece igualmente en el hero o en la lista de últimas notas.
    await expect(page.getByText(/La (nota de la semana|última nota)/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Últimas notas' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Bienvenida a Epsilon/ })).toHaveAttribute(
      'href',
      WELCOME_PATH,
    );
    await expect(page.getByRole('link', { name: /Ver todas las notas/ })).toHaveAttribute(
      'href',
      '/blog',
    );
  });

  test('presenta la página sobre Epsilon', async ({ page }) => {
    const response = await page.goto('/about');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Un cuaderno sobre cómo se construyen las cosas.',
      }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Qué es Epsilon' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Explorar el blog/ })).toHaveAttribute(
      'href',
      '/blog',
    );
  });
});

test.describe('listado', () => {
  test('muestra las entradas y navega al detalle', async ({ page }) => {
    const response = await page.goto('/blog');

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Blogs' })).toBeVisible();
    await page.getByRole('link', { name: /Bienvenida a Epsilon/ }).click();

    await expect(page).toHaveURL(new RegExp(`${WELCOME_PATH}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Bienvenida a Epsilon' })).toBeVisible();
  });

  test('explica cuando una página del archivo está vacía', async ({ page }) => {
    const response = await page.goto('/blog?page=2');

    expect(response?.status()).toBe(200);
    await expect(page.getByText('Esta página no tiene entradas.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Volver al inicio del archivo/ })).toHaveAttribute(
      'href',
      '/blog',
    );
  });
});

test.describe('portafolio', () => {
  test('lista los casos de estudio y navega a su ficha', async ({ page }) => {
    const response = await page.goto('/work');

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Trabajo' })).toBeVisible();

    const card = page.getByRole('link', { name: /Rediseño del panel editorial/ });
    await expect(card).toHaveAttribute('href', '/work/rediseno-del-panel-editorial');
    await card.click();

    await expect(page).toHaveURL(/\/work\/rediseno-del-panel-editorial$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Rediseño del panel editorial' }),
    ).toBeVisible();
    await expect(page.getByText('Diseño y desarrollo')).toBeVisible();
    await expect(page.getByText('Next.js', { exact: true })).toBeVisible();
  });

  test('no mezcla casos de estudio con el archivo de blogs', async ({ page }) => {
    await page.goto('/blog');

    await expect(page.getByRole('link', { name: /Rediseño del panel editorial/ })).toHaveCount(0);
  });

  test('redirige la URL de blog de un caso a su ruta canónica', async ({ page }) => {
    const response = await page.goto('/blog/rediseno-del-panel-editorial');

    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/work\/rediseno-del-panel-editorial$/);
  });
});

test.describe('entornos no productivos', () => {
  test('bloquean la indexación por cabecera y por robots.txt', async ({ request }) => {
    const home = await request.get('/');

    expect(home.headers()['x-robots-tag']).toBe('noindex, nofollow');

    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toContain('Disallow: /');
  });
});

test.describe('observabilidad', () => {
  const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  test('asigna un identificador distinto a cada petición', async ({ request }) => {
    const first = await request.get('/');
    const second = await request.get('/');

    const firstId = first.headers()['x-request-id'];
    const secondId = second.headers()['x-request-id'];

    expect(firstId).toMatch(REQUEST_ID);
    expect(secondId).toMatch(REQUEST_ID);
    expect(firstId).not.toBe(secondId);
  });

  test('conserva un identificador entrante válido', async ({ request }) => {
    const response = await request.get('/', {
      headers: { 'x-request-id': 'prueba-12345678' },
    });

    expect(response.headers()['x-request-id']).toBe('prueba-12345678');
  });

  test('la salud confirma la aplicación y la base', async ({ request }) => {
    const response = await request.get('/api/health');
    const body = await response.json();

    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-store');
    expect(body).toMatchObject({
      status: 'ok',
      database: 'up',
      version: expect.any(String),
      commit: expect.any(String),
    });
    expect(body.durationMs).toBeGreaterThanOrEqual(0);
  });
});

test.describe('detalle', () => {
  test('renderiza bloques, código, imagen y datos estructurados', async ({ page }) => {
    const response = await page.goto(WELCOME_PATH);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Bienvenida a Epsilon' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Qué vas a encontrar' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Los bloques también se ven' })).toBeVisible();
    await expect(page.locator('.shiki-block pre.shiki')).toBeVisible();
    await expect(page.locator('.shiki-block .highlighted-line')).toHaveCount(2);
    await expect(page.locator('aside[role="note"]')).toHaveCount(2);

    const image = page.getByRole('img', {
      name: 'Diagrama de bloques de contenido que se transforman en HTML',
    });
    await expect(image).toBeVisible();
    expect(
      await image.evaluate((node) => (node as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0);

    const cover = page.getByRole('img', { name: 'Portada de Bienvenida a Epsilon' });
    await expect(cover).toBeVisible();
    expect(
      await cover.evaluate((node) => (node as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0);

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${WELCOME_PATH}$`),
    );

    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toBeTruthy();
    const data = JSON.parse(jsonLd ?? '{}') as Record<string, unknown>;

    expect(data['@type']).toBe('Article');
    expect(data.headline).toBe('Bienvenida a Epsilon');
    expect(data.url).toMatch(new RegExp(`${WELCOME_PATH}$`));
    expect(data.image).toMatch(/\/images\/covers\/bienvenida-a-epsilon\.webp$/);
  });

  test('responde 404 con un mensaje útil para entradas inexistentes', async ({ page }) => {
    const response = await page.goto('/blog/no-existe');

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Ver todos los escritos/ })).toHaveAttribute(
      'href',
      '/blog',
    );
    await expect(page.getByText('No pudimos completar esta página.')).toHaveCount(0);
  });

  test('responde 404 en rutas que no existen', async ({ page }) => {
    const response = await page.goto('/esta-ruta-no-existe');

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';
import { E2E_COVER, deleteDraft, login } from './support.ts';

const PROBLEM_PATH = '/blog/construir-epsilon-el-problema';
const DISCOVERY_PATH = '/blog/construir-epsilon-el-descubrimiento';
const NEXT_PATH = '/blog/construir-epsilon-lo-que-viene';

test.describe('etiquetas públicas', () => {
  test('lista solo entradas visibles con la etiqueta y publica CollectionPage', async ({
    page,
  }) => {
    const response = await page.goto('/tags/arquitectura');

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Arquitectura' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Bienvenida a Epsilon/ })).toHaveAttribute(
      'href',
      '/blog/bienvenida-a-epsilon',
    );
    await expect(page.getByRole('link', { name: /Rediseño del panel editorial/ })).toHaveAttribute(
      'href',
      '/work/rediseno-del-panel-editorial',
    );
    await expect(
      page.getByRole('link', { name: /Construir Epsilon: el problema/ }),
    ).toHaveAttribute('href', PROBLEM_PATH);
    await expect(
      page.getByRole('link', { name: /Construir Epsilon: el descubrimiento/ }),
    ).toHaveAttribute('href', DISCOVERY_PATH);

    for (const hidden of [
      'Borrador de ejemplo',
      'Entrada archivada',
      'Arquitectura de la plataforma',
    ]) {
      await expect(page.getByRole('link', { name: new RegExp(hidden) })).toHaveCount(0);
    }

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/tags\/arquitectura$/,
    );

    const jsonLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}',
    ) as {
      '@type': string;
      url: string;
      isPartOf: { '@type': string };
      mainEntity: { '@type': string; numberOfItems: number; itemListElement: unknown[] };
    };

    expect(jsonLd['@type']).toBe('CollectionPage');
    expect(jsonLd.url).toMatch(/\/tags\/arquitectura$/);
    expect(jsonLd.isPartOf['@type']).toBe('WebSite');
    expect(jsonLd.mainEntity['@type']).toBe('ItemList');
    expect(jsonLd.mainEntity.numberOfItems).toBe(4);
    expect(jsonLd.mainEntity.itemListElement).toHaveLength(4);
  });

  test('oculta etiquetas que solo usan borradores, archivadas o programadas', async ({
    page,
  }) => {
    for (const slug of ['borradores', 'portafolio', 'next-js', 'no-existe']) {
      const response = await page.goto(`/tags/${slug}`);

      expect(response?.status(), slug).toBe(404);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Esta página no existe' }),
      ).toBeVisible();
    }
  });
});

test.describe('series públicas', () => {
  test('ordena las partes visibles sin revelar el hueco del borrador', async ({ page }) => {
    const response = await page.goto('/series/construir-epsilon');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Construir Epsilon' }),
    ).toBeVisible();
    await expect(page.getByText('3 partes publicadas para leer en orden.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Empezar por la parte 1/ })).toHaveAttribute(
      'href',
      PROBLEM_PATH,
    );

    await expect(page.getByText('Parte 1', { exact: true })).toBeVisible();
    await expect(page.getByText('Parte 2', { exact: true })).toBeVisible();
    await expect(page.getByText('Parte 3', { exact: true })).toBeVisible();
    await expect(page.getByText('Parte 4')).toHaveCount(0);

    const titles = await page.locator('main ol h2').allTextContents();
    expect(titles).toEqual([
      'Construir Epsilon: el problema',
      'Construir Epsilon: el descubrimiento',
      'Construir Epsilon: lo que viene',
    ]);
    await expect(page.getByRole('link', { name: /Borrador de ejemplo/ })).toHaveCount(0);

    const jsonLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}',
    ) as {
      '@type': string;
      mainEntity: { numberOfItems: number; itemListElement: Array<{ url: string }> };
    };

    expect(jsonLd['@type']).toBe('CollectionPage');
    expect(jsonLd.mainEntity.numberOfItems).toBe(3);
    expect(jsonLd.mainEntity.itemListElement[0]?.url).toMatch(
      new RegExp(`${PROBLEM_PATH}$`),
    );
  });

  test('responde 404 para series inexistentes o sin partes visibles', async ({ page }) => {
    const response = await page.goto('/series/no-existe');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Esta página no existe' }),
    ).toBeVisible();
  });
});

test.describe('detalle con descubrimiento', () => {
  test('muestra etiquetas, navegación de serie y relacionados visibles', async ({ page }) => {
    const response = await page.goto(PROBLEM_PATH);

    expect(response?.status()).toBe(200);

    const tags = page.getByRole('list', { name: 'Etiquetas' });
    await expect(tags.getByRole('link', { name: 'Construir Epsilon' })).toHaveAttribute(
      'href',
      '/tags/construir-epsilon',
    );
    await expect(tags.getByRole('link', { name: 'Arquitectura' })).toHaveAttribute(
      'href',
      '/tags/arquitectura',
    );

    const seriesNav = page.getByRole('navigation', { name: 'Serie Construir Epsilon' });
    await expect(seriesNav).toBeVisible();
    await expect(seriesNav.getByText('Parte 1 de 3')).toBeVisible();
    await expect(seriesNav.getByRole('link', { name: /Parte siguiente/ })).toHaveAttribute(
      'href',
      DISCOVERY_PATH,
    );
    await expect(seriesNav.getByRole('link', { name: /Parte anterior/ })).toHaveCount(0);
    await expect(seriesNav.getByRole('link', { name: /Serie: Construir Epsilon/ })).toHaveAttribute(
      'href',
      '/series/construir-epsilon',
    );

    const related = page.getByRole('region', { name: 'Contenido relacionado' });
    await expect(related).toBeVisible();
    await expect(related.getByRole('link').first()).toHaveAttribute('href', DISCOVERY_PATH);
    await expect(related.getByRole('link', { name: /Construir Epsilon: lo que viene/ })).toHaveAttribute(
      'href',
      NEXT_PATH,
    );
    await expect(related.getByRole('link')).toHaveCount(3);
  });

  test('enlaza la parte anterior y siguiente en el centro de la serie', async ({ page }) => {
    await page.goto(DISCOVERY_PATH);

    const seriesNav = page.getByRole('navigation', { name: 'Serie Construir Epsilon' });
    await expect(seriesNav.getByText('Parte 2 de 3')).toBeVisible();
    await expect(seriesNav.getByRole('link', { name: /Parte anterior/ })).toHaveAttribute(
      'href',
      PROBLEM_PATH,
    );
    await expect(seriesNav.getByRole('link', { name: /Parte siguiente/ })).toHaveAttribute(
      'href',
      NEXT_PATH,
    );
  });

  test('muestra etiquetas y relacionados también en casos de estudio', async ({ page }) => {
    await page.goto('/work/rediseno-del-panel-editorial');

    const tags = page.getByRole('list', { name: 'Etiquetas' });
    await expect(tags.getByRole('link', { name: 'MongoDB' })).toHaveAttribute(
      'href',
      '/tags/mongodb',
    );
    await expect(tags.getByRole('link', { name: 'Contenido' })).toHaveAttribute(
      'href',
      '/tags/contenido',
    );

    const related = page.getByRole('region', { name: 'Contenido relacionado' });
    await expect(related.getByRole('link', { name: /Bienvenida a Epsilon/ })).toHaveAttribute(
      'href',
      '/blog/bienvenida-a-epsilon',
    );
  });
});

test.describe('búsqueda', () => {
  test('la cabecera envía la consulta por GET a /search y resume resultados', async ({
    page,
  }) => {
    await page.goto('/blog');
    await page.locator('#site-search-q').fill('taxonomia');
    await page.locator('#site-search-q').press('Enter');

    await expect(page).toHaveURL(/\/search\?q=taxonomia$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Buscar' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Construir Epsilon: el descubrimiento/ }),
    ).toHaveAttribute('href', DISCOVERY_PATH);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test('pide una consulta, rechaza consultas largas y declara noindex', async ({ page }) => {
    const empty = await page.goto('/search');

    expect(empty?.status()).toBe(200);
    await expect(
      page.getByText(/Escribe al menos dos caracteres para buscar/),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      /noindex/,
    );

    await page.goto('/search?q=a');
    await expect(
      page.getByText(/Escribe al menos dos caracteres para buscar/),
    ).toBeVisible();

    await page.goto(`/search?q=${'a'.repeat(101)}`);
    await expect(page.getByText(/La búsqueda admite como máximo 100 caracteres/)).toBeVisible();
  });

  test('no revela borradores ni entradas no publicadas', async ({ page }) => {
    await page.goto('/search?q=%22no%20debe%20aparecer%22');
    await expect(page.getByText(/No encontramos resultados/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Borrador de ejemplo/ })).toHaveCount(0);

    await page.goto('/search?q=%22no%20se%20lista%22');
    await expect(page.getByText(/No encontramos resultados/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Entrada archivada/ })).toHaveCount(0);
  });
});

test.describe('sitemap', () => {
  test('incluye entradas, etiquetas y series visibles y excluye /search y taxonomía oculta', async ({
    request,
  }) => {
    const response = await request.get('/sitemap.xml');
    const body = await response.text();

    expect(response.status()).toBe(200);
    expect(body).toContain('/tags/arquitectura<');
    expect(body).toContain('/series/construir-epsilon<');
    expect(body).toContain('/blog/bienvenida-a-epsilon<');
    expect(body).not.toContain('/search');
    expect(body).not.toContain('/tags/borradores');
    expect(body).not.toContain('/tags/portafolio');
    expect(body).not.toContain('/tags/next-js');
    expect(body).not.toContain('/blog/borrador-de-ejemplo');
    expect(body).not.toContain('/blog/entrada-archivada');
  });
});

test.describe('panel editorial: etiquetas y series', () => {
  test('añade etiquetas con sugerencias, crea una serie y rechaza órdenes repetidos', async ({
    page,
  }) => {
    await login(page);

    await page.goto('/admin/posts/new');
    await page.getByLabel('Título', { exact: true }).fill('Entrada con etiquetas de prueba');
    await page
      .getByLabel('Resumen', { exact: true })
      .fill('Una entrada para probar etiquetas y series en el panel.');
    await page.getByLabel('Portada', { exact: true }).fill(E2E_COVER);

    // Etiqueta nueva con Enter y duplicado por slug que no crea otro chip.
    const tagInput = page.getByLabel('Añadir etiqueta', { exact: true });
    await tagInput.fill('Diseño editorial');
    await tagInput.press('Enter');
    await expect(
      page.getByRole('button', { name: 'Quitar la etiqueta Diseño editorial' }),
    ).toBeVisible();
    await tagInput.fill('diseno editorial');
    await tagInput.press('Enter');
    await expect(page.getByRole('button', { name: /^Quitar la etiqueta/ })).toHaveCount(1);

    // Sugerencia existente de la semilla.
    await expect(page.getByText('Sugerencias existentes')).toBeVisible();
    await page.getByRole('button', { name: /^MongoDB\b/ }).click();
    await expect(page.getByRole('button', { name: 'Quitar la etiqueta MongoDB' })).toBeVisible();

    // Serie nueva con número de parte 1.
    await page.getByLabel('Pertenencia a una serie').selectOption('new');
    await page.getByLabel('Título de la serie').fill('Serie de prueba e2e');
    await page.getByLabel('Número de parte').fill('1');

    await page.getByRole('button', { name: 'Crear borrador' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
    await expect(page.getByRole('button', { name: 'Quitar la etiqueta MongoDB' })).toBeVisible();
    await expect(page.getByLabel('Serie', { exact: true })).toHaveValue('serie-de-prueba-e2e');
    await expect(page.getByLabel('Número de parte')).toHaveValue('1');

    const firstEditPath = new URL(page.url()).pathname;

    // Quitar una etiqueta y guardar los metadatos.
    await page.getByRole('button', { name: 'Quitar la etiqueta MongoDB' }).click();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(/\/edit\?guardada=1$/);
    await expect(page.getByText('Metadatos guardados.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quitar la etiqueta MongoDB' })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Quitar la etiqueta Diseño editorial' }),
    ).toBeVisible();

    // Segunda entrada: el orden 1 de la misma serie choca con el índice único.
    await page.goto('/admin/posts/new');
    await page.getByLabel('Título', { exact: true }).fill('Segunda parte de prueba');
    await page
      .getByLabel('Resumen', { exact: true })
      .fill('Una segunda entrada para probar el orden de la serie.');
    await page.getByLabel('Portada', { exact: true }).fill(E2E_COVER);
    await page.getByLabel('Pertenencia a una serie').selectOption('existing');
    await page.getByLabel('Serie', { exact: true }).selectOption('serie-de-prueba-e2e');
    await page.getByLabel('Número de parte').fill('1');
    await page.getByRole('button', { name: 'Crear borrador' }).click();

    await expect(
      page.getByText('Ese número de parte ya está ocupado en la serie. Elige otro.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/posts\/new$/);

    await page.getByLabel('Número de parte').fill('2');
    await page.getByRole('button', { name: 'Crear borrador' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
    await expect(page.getByLabel('Número de parte')).toHaveValue('2');

    const secondEditPath = new URL(page.url()).pathname;

    await deleteDraft(page, secondEditPath, 'segunda-parte-de-prueba');
    await deleteDraft(page, firstEditPath, 'entrada-con-etiquetas-de-prueba');
  });
});

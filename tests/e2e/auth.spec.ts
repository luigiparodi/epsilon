import { expect, test } from '@playwright/test';
import { E2E_ADMIN_EMAIL } from './config.ts';
import {
  E2E_COVER,
  SEEDED_POSTS,
  createDraft,
  deleteDraft,
  login,
} from './support.ts';

/**
 * Las pruebas que escriben comparten la misma base, así que se ejecutan en
 * serie. Cada una inicia sesión por su cuenta y limpia lo que crea: ninguna
 * depende de los datos que deje otra.
 */
test.describe.configure({ mode: 'serial' });

test('todas las rutas internas responden 404 sin sesión', async ({ page }) => {
  const routes = [
    '/admin',
    '/admin/posts',
    '/admin/posts/new',
    '/admin/posts/000000000000000000000000/edit',
    '/admin/metrics',
    '/admin/change-password',
  ];

  for (const route of routes) {
    const response = await page.goto(route);

    expect(response?.status(), route).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Esta página no existe' }),
    ).toBeVisible();
  }

  // El acceso sigue siendo público: solo se oculta el área interna.
  const loginPage = await page.goto('/admin/login');
  expect(loginPage?.status()).toBe(200);
});

test('las credenciales incorrectas no revelan si la cuenta existe', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill('clave-que-no-es');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Correo o contraseña incorrectos.', { exact: true })).toBeVisible();

  await page.getByLabel('Correo', { exact: true }).fill('nadie@epsilon.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('clave-que-no-es');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Correo o contraseña incorrectos.', { exact: true })).toBeVisible();
});

test('el listado editorial muestra estados, filtros y la ficha de la entrada', async ({ page }) => {
  await login(page);

  await page.getByRole('link', { name: 'Entradas', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Entradas' })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.welcome.title }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.draft.title }),
  ).toBeVisible();
  await expect(page.getByText('Publicada', { exact: true }).first()).toBeVisible();

  const statusFilters = page.getByRole('navigation', { name: 'Filtrar por estado' });
  const typeFilters = page.getByRole('navigation', { name: 'Filtrar por tipo' });

  await statusFilters.getByRole('link', { name: /^Borrador/ }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?status=draft$/);
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.draft.title }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.welcome.title }),
  ).toHaveCount(0);

  await statusFilters.getByRole('link', { name: /^Todas/ }).click();
  await expect(page).toHaveURL(/\/admin\/posts$/);
  await typeFilters.getByRole('link', { name: 'Análisis', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?type=deep_dive$/);
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.scheduled.title }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.welcome.title }),
  ).toHaveCount(0);

  await page.getByRole('link', { name: 'Abrir' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Editar entrada' })).toBeVisible();
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    SEEDED_POSTS.scheduled.title,
  );
  await expect(page.getByText('Ver JSON de bloques')).toBeVisible();
});

test('destaca una entrada en la portada y la quita', async ({ page }) => {
  await login(page);

  await page.getByRole('link', { name: 'Entradas', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Entradas' })).toBeVisible();
  await page
    .getByRole('link', { name: SEEDED_POSTS.welcome.title, exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Editar entrada' })).toBeVisible();

  const editPath = new URL(page.url()).pathname;
  const panel = page.locator('section').filter({
    has: page.getByRole('heading', { level: 2, name: 'Nota destacada' }),
  });

  await expect(panel.getByText('En portada')).toBeVisible();
  await panel.getByRole('button', { name: 'Quitar de la portada' }).click();
  await expect(page.getByText('La entrada dejó de estar destacada.')).toBeVisible();

  await page.goto(editPath);
  await page.getByRole('button', { name: 'Destacar en la portada' }).click();
  await expect(page.getByText('Entrada destacada en la portada.')).toBeVisible();

  await page.goto('/');
  await expect(page.getByText('La nota de la semana')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: SEEDED_POSTS.welcome.title }),
  ).toBeVisible();
});

test('crea una entrada y guarda sus metadatos con validación por campo', async ({ page }) => {
  await login(page);

  await page.goto('/admin/posts/new');
  await expect(page.getByRole('heading', { level: 1, name: 'Nueva entrada' })).toBeVisible();

  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page.getByText('Escribe un título.')).toBeVisible();
  await expect(page.getByText('Escribe un resumen.')).toBeVisible();
  await expect(page.getByText('Ingresa la portada de la entrada.')).toBeVisible();

  await page.getByLabel('Título', { exact: true }).fill('Entrada de prueba');
  await page
    .getByLabel('Resumen', { exact: true })
    .fill('Un resumen breve para la entrada de prueba.');
  await page.getByLabel('Tipo de entrada', { exact: true }).selectOption('deep_dive');
  await page.getByLabel('Portada', { exact: true }).fill('/images/covers/epsilon.png');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page.getByText('La portada debe ser un archivo .webp')).toBeVisible();

  await page.getByLabel('Portada', { exact: true }).fill(E2E_COVER);

  await expect(page.getByLabel('Slug', { exact: true })).toHaveValue('entrada-de-prueba');

  await page.getByLabel('Slug', { exact: true }).fill(SEEDED_POSTS.welcome.slug);
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page.getByText('Ese slug ya está en uso.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: SEEDED_POSTS.welcome.title, exact: true }),
  ).toHaveAttribute('href', /\/admin\/posts\/[0-9a-f]{24}\/edit$/);

  await page.getByLabel('Slug', { exact: true }).fill('entrada-de-prueba');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
  await expect(page.getByText('Entrada creada como borrador.')).toBeVisible();
  await expect(page.locator('header').getByText('Borrador', { exact: true })).toBeVisible();

  const editPath = new URL(page.url()).pathname;

  await page.getByLabel('Slug', { exact: true }).fill(SEEDED_POSTS.welcome.slug);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Ese slug ya está en uso.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: SEEDED_POSTS.welcome.title, exact: true }),
  ).toHaveAttribute('href', /\/admin\/posts\/[0-9a-f]{24}\/edit$/);

  await page.getByLabel('Slug', { exact: true }).fill('entrada-de-prueba');
  await page.getByLabel('Título', { exact: true }).fill('Entrada de prueba editada');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/edit\?guardada=1$/);
  await expect(page.getByText('Metadatos guardados.')).toBeVisible();
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    'Entrada de prueba editada',
  );

  await deleteDraft(page, editPath, 'entrada-de-prueba');
});

test('edita el contenido por bloques y lo guarda como JSON canónico', async ({ page }) => {
  await login(page);

  const editPath = await createDraft(page, {
    title: 'Contenido por bloques',
    excerpt: 'Una entrada para probar el editor visual de contenido.',
  });
  await expect(page.getByRole('heading', { level: 2, name: 'Editor de bloques' })).toBeVisible();

  const paragraph = page.getByRole('textbox', { name: 'Párrafo 1' });
  await paragraph.click();
  await page.keyboard.type('Hola desde el editor.');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+b');

  await page.getByLabel('Agregar bloque').selectOption('heading-2');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  const heading = page.getByRole('textbox', { name: 'Encabezado H2 2' });
  await heading.click();
  await page.keyboard.type('Sección de prueba');

  await page.getByLabel('Agregar bloque').selectOption('code');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();

  await page.getByRole('button', { name: 'Guardar contenido' }).click();
  await expect(
    page.getByText('El bloque de código no puede estar vacío.').first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/edit(\?.*)?$/);

  await page.getByRole('textbox', { name: 'Lenguaje', exact: true }).fill('ts');
  await page.getByRole('textbox', { name: /Archivo/ }).fill('src/ejemplo.ts');
  await page.getByRole('textbox', { name: 'Código', exact: true }).fill('const a = 1;\nconst b = 2;');
  await page.getByRole('textbox', { name: /Líneas resaltadas/ }).fill('2');

  await page.getByRole('button', { name: 'Guardar contenido' }).click();
  await expect(page).toHaveURL(/\/edit\?contenido=1$/);
  await expect(page.getByText('Contenido guardado.')).toBeVisible();

  await page.getByText('Ver JSON de bloques (solo lectura)').click();
  await expect(page.getByText('"filename": "src/ejemplo.ts"')).toBeVisible();
  await expect(page.getByText('"bold"')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Párrafo 1' })).toHaveText(
    'Hola desde el editor.',
  );
  await expect(page.getByRole('textbox', { name: 'Encabezado H2 2' })).toHaveText(
    'Sección de prueba',
  );
  await expect(page.getByRole('textbox', { name: 'Código', exact: true })).toHaveValue(
    'const a = 1;\nconst b = 2;',
  );

  await deleteDraft(page, editPath, 'contenido-por-bloques');
});

test('publica y despublica una entrada desde el panel', async ({ page }) => {
  await login(page);

  const editPath = await createDraft(page, {
    title: 'Entrada para publicar',
    excerpt: 'Una entrada creada por la prueba de publicación.',
  });

  const paragraph = page.getByRole('textbox', { name: 'Párrafo 1' });
  await paragraph.click();
  await page.keyboard.type('Contenido de la entrada que se publica y se despublica.');
  await page.getByRole('button', { name: 'Guardar contenido' }).click();
  await expect(page).toHaveURL(/\/edit\?contenido=1$/);

  await expect(page.getByRole('heading', { level: 2, name: 'Estado de la entrada' })).toBeVisible();
  await page.getByRole('button', { name: 'Publicar ahora' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=publicada$/);
  await expect(page.getByText('Entrada publicada.', { exact: true })).toBeVisible();
  await expect(page.locator('header').getByText('Publicada', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver en el blog' })).toBeVisible();

  const publicPage = await page.goto('/blog/entrada-para-publicar');
  expect(publicPage?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Entrada para publicar' }),
  ).toBeVisible();

  // La portada es estática: debe reflejar la publicación sin esperar al ISR.
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 3, name: 'Entrada para publicar' }),
  ).toBeVisible();

  await page.goto(editPath);
  await page.getByRole('button', { name: 'Despublicar' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=despublicada$/);
  await expect(
    page.getByText('Entrada despublicada y devuelta a borrador.', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('header').getByText('Borrador', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver en el blog' })).toHaveCount(0);

  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 3, name: 'Entrada para publicar' }),
  ).toHaveCount(0);

  await deleteDraft(page, editPath, 'entrada-para-publicar');
});

test('flujo completo: crear, publicar, renombrar y leer', async ({ page }) => {
  await login(page);

  const editPath = await createDraft(page, {
    title: 'Flujo completo de publicación',
    excerpt: 'Una entrada creada por la prueba de extremo a extremo.',
  });

  const paragraph = page.getByRole('textbox', { name: 'Párrafo 1' });
  await paragraph.click();
  await page.keyboard.type('Contenido publicado por la prueba de extremo a extremo.');
  await page.getByRole('button', { name: 'Guardar contenido' }).click();
  await expect(page).toHaveURL(/\/edit\?contenido=1$/);

  await page.getByRole('button', { name: 'Publicar ahora' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=publicada$/);

  const publicPage = await page.goto('/blog/flujo-completo-de-publicacion');
  expect(publicPage?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Flujo completo de publicación' }),
  ).toBeVisible();
  await expect(
    page.getByText('Contenido publicado por la prueba de extremo a extremo.'),
  ).toBeVisible();

  await page.goto(editPath);
  await page.getByLabel('Slug', { exact: true }).fill('flujo-completo-renombrado');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/edit\?guardada=1$/);

  const renamed = await page.goto('/blog/flujo-completo-renombrado');
  expect(renamed?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Flujo completo de publicación' }),
  ).toBeVisible();

  const redirect = await page.request.get('/blog/flujo-completo-de-publicacion', {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers()['location']).toContain('/blog/flujo-completo-renombrado');

  await page.goto(editPath);
  await page.getByRole('button', { name: 'Despublicar' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=despublicada$/);

  const hidden = await page.goto('/blog/flujo-completo-renombrado');
  expect(hidden?.status()).toBe(404);

  await deleteDraft(page, editPath, 'flujo-completo-renombrado');
});

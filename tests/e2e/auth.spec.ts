import { expect, test } from '@playwright/test';
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, E2E_NEW_PASSWORD } from './config.ts';

test.describe.configure({ mode: 'serial', retries: 0 });

async function fillLogin(page: import('@playwright/test').Page, password: string) {
  await page.getByLabel('Correo', { exact: true }).fill(E2E_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('todas las rutas internas responden 404 sin sesión', async ({ page }) => {
  const routes = [
    '/admin',
    '/admin/posts',
    '/admin/posts/new',
    '/admin/posts/000000000000000000000000/edit',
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
  const login = await page.goto('/admin/login');
  expect(login?.status()).toBe(200);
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

  await page.getByLabel('Slug', { exact: true }).fill('bienvenida-a-epsilon');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page.getByText('Ese slug ya está en uso.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Bienvenida a Epsilon', exact: true }),
  ).toHaveAttribute('href', /\/admin\/posts\/[0-9a-f]{24}\/edit$/);

  await page.getByLabel('Slug', { exact: true }).fill('entrada-de-prueba');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
  await expect(page.getByText('Entrada creada como borrador.')).toBeVisible();
  await expect(page.locator('header').getByText('Borrador', { exact: true })).toBeVisible();

  await page.getByLabel('Slug', { exact: true }).fill('bienvenida-a-epsilon');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Ese slug ya está en uso.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Bienvenida a Epsilon', exact: true }),
  ).toHaveAttribute('href', /\/admin\/posts\/[0-9a-f]{24}\/edit$/);

  await page.getByLabel('Slug', { exact: true }).fill('entrada-de-prueba');
  await page.getByLabel('Título', { exact: true }).fill('Entrada de prueba editada');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/edit\?guardada=1$/);
  await expect(page.getByText('Metadatos guardados.')).toBeVisible();
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    'Entrada de prueba editada',
  );
});

test('edita el contenido por bloques y lo guarda como JSON canónico', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/posts/new');
  await page.getByLabel('Título', { exact: true }).fill('Contenido por bloques');
  await page
    .getByLabel('Resumen', { exact: true })
    .fill('Una entrada para probar el editor visual de contenido.');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);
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
});

test('publica y despublica una entrada desde el panel', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/posts?status=draft');
  const item = page
    .locator('li')
    .filter({ has: page.getByRole('heading', { level: 2, name: 'Contenido por bloques' }) });
  await item.getByRole('link', { name: 'Abrir' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Estado de la entrada' })).toBeVisible();
  const editPath = new URL(page.url()).pathname;

  await page.getByRole('button', { name: 'Publicar ahora' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=publicada$/);
  await expect(page.getByText('Entrada publicada.', { exact: true })).toBeVisible();
  await expect(page.locator('header').getByText('Publicada', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver en el blog' })).toBeVisible();

  const publicPage = await page.goto('/blog/contenido-por-bloques');
  expect(publicPage?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Contenido por bloques' }),
  ).toBeVisible();

  // La portada es estática: debe reflejar la publicación sin esperar al ISR.
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 3, name: 'Contenido por bloques' }),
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
    page.getByRole('heading', { level: 3, name: 'Contenido por bloques' }),
  ).toHaveCount(0);

  await page.goto(editPath);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Estado de la entrada' }),
  ).toBeVisible();
  await page.getByText('Quiero eliminar este borrador').click();
  await page.getByRole('button', { name: 'Eliminar definitivamente' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?eliminada=contenido-por-bloques$/);
  await expect(page.getByText('Borrador eliminado.', { exact: false })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Contenido por bloques' }),
  ).toHaveCount(0);

  const removed = await page.goto('/blog/contenido-por-bloques');
  expect(removed?.status()).toBe(404);
});

test('flujo completo: crear, publicar, renombrar y leer', async ({ page }) => {
  await page.goto('/admin/login');
  await fillLogin(page, E2E_NEW_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/posts/new');
  await page.getByLabel('Título', { exact: true }).fill('Flujo completo de publicación');
  await page
    .getByLabel('Resumen', { exact: true })
    .fill('Una entrada creada por la prueba de extremo a extremo.');
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f]{24}\/edit\?creada=1$/);

  const paragraph = page.getByRole('textbox', { name: 'Párrafo 1' });
  await paragraph.click();
  await page.keyboard.type('Contenido publicado por la prueba de extremo a extremo.');
  await page.getByRole('button', { name: 'Guardar contenido' }).click();
  await expect(page).toHaveURL(/\/edit\?contenido=1$/);

  await page.getByRole('button', { name: 'Publicar ahora' }).click();
  await expect(page).toHaveURL(/\/edit\?estado=publicada$/);
  const editPath = new URL(page.url()).pathname;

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

  await page.goto(editPath);
  await page.getByText('Quiero eliminar este borrador').click();
  await page.getByRole('button', { name: 'Eliminar definitivamente' }).click();
  await expect(page).toHaveURL(/\/admin\/posts\?eliminada=flujo-completo-renombrado$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Flujo completo de publicación' }),
  ).toHaveCount(0);
});

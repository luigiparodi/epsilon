import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

/**
 * Presupuesto de AC-10: el JavaScript que descarga la primera visita al
 * detalle, comprimido con gzip, no puede superar 150 KB. Se usan los recursos
 * de script que el navegador solicita realmente, así que los polyfills con
 * `nomodule` —que un navegador moderno ignora— no inflan la cuenta.
 */
const FIRST_LOAD_BUDGET = 150 * 1024;
const DETAIL_PATH = '/blog/bienvenida-a-epsilon';

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

test('el detalle mantiene el JS de primera carga bajo el presupuesto', async ({
  page,
  request,
  baseURL,
}) => {
  await page.goto(DETAIL_PATH, { waitUntil: 'networkidle' });

  const sources = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((entry) => (entry as PerformanceResourceTiming).initiatorType === 'script')
      .map((entry) => entry.name),
  );

  const origin = new URL(baseURL ?? page.url()).origin;
  const urls = [...new Set(sources)].filter((url) => new URL(url).origin === origin);

  expect(urls.length, 'El detalle no cargó ningún chunk de JavaScript').toBeGreaterThan(0);

  let total = 0;
  const detail: string[] = [];

  for (const url of urls) {
    const response = await request.get(url);
    expect(response.ok(), `No se pudo descargar ${url}`).toBe(true);

    const gzipSize = gzipSync(await response.body()).length;
    total += gzipSize;
    detail.push(`  ${url.split('/').at(-1)}: ${formatKb(gzipSize)}`);
  }

  console.log(
    `JS de primera carga en ${DETAIL_PATH}: ${formatKb(total)}\n${detail.join('\n')}`,
  );

  expect(total, `JS de primera carga: ${formatKb(total)}`).toBeLessThanOrEqual(
    FIRST_LOAD_BUDGET,
  );
});

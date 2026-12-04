import { defineConfig, devices } from '@playwright/test';
import {
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  E2E_MONGODB_DB,
} from './tests/e2e/config.ts';

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

/**
 * Las pruebas corren contra un build de producción en un puerto separado para
 * que el indicador de desarrollo de Next no altere axe ni los tiempos. La base
 * `_e2e` se recrea en cada corrida y nunca comparte datos con desarrollo.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /setup\.spec\.ts/,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      testIgnore: /setup\.spec\.ts/,
    },
  ],
  webServer: {
    command: `node --env-file-if-exists=.env tests/e2e/prepare.ts && npm run build && npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      APP_ENV: 'test',
      SITE_URL: process.env.E2E_SITE_URL ?? baseURL,
      MONGODB_DB: E2E_MONGODB_DB,
      ADMIN_EMAIL: E2E_ADMIN_EMAIL,
      ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
    },
  },
});

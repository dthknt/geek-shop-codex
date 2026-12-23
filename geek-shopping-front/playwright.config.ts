import { defineConfig } from '@playwright/test';
import { origins } from './e2e/origins.mjs';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  use: {
    browserName: 'chromium',
    viewport: { width: 1280, height: 720 },
    baseURL: origins.local.front,
    trace: 'retain-on-failure',
  },
  webServer: Object.entries(origins).map(([mode, { api, front }]) => ({
    command: `node node_modules/next/dist/bin/next ${mode === 'local' ? 'dev' : 'start'} --hostname 127.0.0.1 --port ${new URL(front).port}`,
    cwd: process.env.GEEK_E2E_FRONT_DIR,
    env: { API_BACKEND_ORIGIN: api },
    url: mode === 'local' ? new URL('/products/new', front).href : front,
    timeout: 120_000,
    reuseExistingServer: false,
  })),
});

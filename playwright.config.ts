import { defineConfig, devices } from '@playwright/test';

// The tests run against the built app, the same way it runs on Render.
// Run `npm run build` first, then `npm run test:e2e`.
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  // The tests share one server and play whole games, so they run one at a time.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start -w server',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      PORT: String(PORT),
      // Empty on purpose: the tests use the built-in quiz packs and never write to the real
      // database, even if server/.env.local has a connection string.
      DATABASE_URL: '',
    },
  },
});

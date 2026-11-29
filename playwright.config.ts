import { defineConfig } from '@playwright/test';

// BASE_URL points the suite at a deployed site (T56b). Without it, the built site runs locally.
const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  webServer: remote
    ? undefined
    : { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
  use: { baseURL: remote ?? 'http://localhost:4173' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});

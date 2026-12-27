import { defineConfig } from '@playwright/test';

const PORT = 4330;
/** The slow tests, which analyse satellite images. */
const SATELLITE = '**/satellite-demos.spec.ts';

/** Tests the built site in `dist/`, so run `npm run build` first. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  // Software rendering is slow, above all on a busy machine.
  expect: { timeout: 45_000 },
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    // The maps need WebGL2, which runs in software here.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
  },
  // CI runs these two groups side by side. Together they cover every test file.
  projects: [
    { name: 'satellite', testMatch: SATELLITE },
    { name: 'site', testIgnore: SATELLITE }
  ],
  // Without --ignore-lock, Astro moves the server to the background when an AI agent runs the tests, and they fail to start.
  webServer: { command: `npm run preview -- --port ${PORT} --ignore-lock`, port: PORT }
});

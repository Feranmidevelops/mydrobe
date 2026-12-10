import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
// 127.0.0.1 rather than localhost, so Windows can't pick ::1 for one side and IPv4 for the other.
const BASE_URL = `http://127.0.0.1:${PORT}`
const CI = !!process.env.CI

// Specs that need their own browser flags run only in their own projects.
const WEBGL_OFF = /webgl-off\.spec\.ts$/
const TOUCH = /mobile-touch\.spec\.ts$/

export default defineConfig({
  testDir: './e2e',
  // e2e/fixtures/*.test.ts belong to Vitest; the performance suite has its own config.
  testMatch: '**/*.spec.ts',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  // Headless WebGL runs on SwiftShader, which leans on the CPU.
  workers: CI ? 1 : 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI ? [['github'], ['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: CI ? 'on-first-retry' : 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // The camera jumps instead of gliding, so views settle at once.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    // The default headless shell renders WebGL 2 with SwiftShader, the same on every machine.
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testIgnore: [WEBGL_OFF, TOUCH],
    },
    // The same specs in WebKit, Safari's engine, as the nearest thing to an iPhone here.
    // Needs `npx playwright install webkit` once.
    {
      name: 'safari',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } },
      testIgnore: [WEBGL_OFF, TOUCH],
      // Playwright's WebKit build for Windows now and then freezes a page outright: its
      // main thread stops answering, with nothing logged, while a photo is being fitted
      // or the 3D view starts. It came and went with no change to the app: from none in
      // 32 visits to several in a few dozen. So a failure here gets one more go in a fresh
      // browser, and the report lists a test that only passed on that go as flaky.
      retries: CI ? 2 : 1,
    },
    // Real browser switches rather than a patched page: no WebGL at all, then WebGL 1 only.
    // (--disable-gpu isn't one of them: Chromium falls back to software rendering.)
    {
      name: 'no-webgl',
      use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'] } },
      testMatch: WEBGL_OFF,
    },
    {
      name: 'webgl1-only',
      use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--disable-webgl2'] } },
      testMatch: WEBGL_OFF,
    },
    // A phone held upright, with a touch screen. Chromium's Pixel 7, sized like a
    // 390×844 phone, since the fingers are driven through the Chrome DevTools Protocol.
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
      testMatch: TOUCH,
    },
  ],
  webServer: {
    // Always the production build, served as it would be. Type checking stays with
    // npm run typecheck, so a half-written spec can't stop the server starting.
    command: `npx vite build && npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: BASE_URL,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
})

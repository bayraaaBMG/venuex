import { defineConfig, devices } from '@playwright/test'

const webgl = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }

/** Тест production build дээр, production-той ижил CSP-тэй сервер дээр явна. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // 3D тест бүр 1 ГБ орчим санах ой авна: 8 ГБ RAM-тай компьютерт WORKERS=1.
  workers: Number(process.env.WORKERS ?? 2),
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npx vite build && node scripts/serve-dist.mjs',
    url: 'http://localhost:4173',
    timeout: 120_000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], launchOptions: webgl } },
    { name: 'android-chromium', use: { ...devices['Pixel 7'], launchOptions: webgl } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 14'] } },
  ],
})

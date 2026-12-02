import { defineConfig, devices } from '@playwright/test'

/** E2E contra o build de produção (vite preview) e o projeto Supabase do .env. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './tests/e2e/teardown.ts',
  // E2E_BASE_URL permite rodar contra o site publicado (ex.: GitHub Pages)
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4173', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'retain-on-failure' },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // iPhone (Safari/WebKit): fluxos principais; a bateria ampla roda no "celular" (Chromium)
    { name: 'iphone', use: { ...devices['iPhone 13'] }, testMatch: /(auth|fluxos|iphone)\.spec\.ts/ },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 180_000 },
})

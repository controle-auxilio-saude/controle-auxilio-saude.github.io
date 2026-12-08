import { defineConfig, devices } from '@playwright/test'

/**
 * Verificação da CSP no build de produção (vite preview), com o Supabase SIMULADO no navegador:
 * todas as requisições ao Supabase são interceptadas e respondidas localmente (nenhuma sai da máquina).
 */
export default defineConfig({
  testDir: 'tests/csp',
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  // serviceWorkers: 'block' — no WebKit, requisições feitas via service worker escapam da
  // interceptação do Playwright; bloqueando, TODAS passam pela simulação do Supabase.
  use: { baseURL: 'http://localhost:4174', locale: 'pt-BR', acceptDownloads: true, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'webkit-iphone', use: { ...devices['iPhone 13'] }, testIgnore: /ux\.spec/ },
  ],
  webServer: { command: 'npm run build && npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, timeout: 180_000 },
})

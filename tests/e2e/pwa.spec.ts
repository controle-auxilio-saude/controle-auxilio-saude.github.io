import { expect, test } from '@playwright/test'

test('PWA: manifest completo, ícones próprios e service worker ativo', async ({ page, request }) => {
  await page.goto('./')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const manifest = await (await request.get(href!)).json()
  expect(manifest.name).toBe('Controle de Despesas do Auxílio Saúde')
  expect(manifest.display).toBe('standalone')
  expect(manifest.lang).toBe('pt-BR')
  expect(manifest.theme_color).toBe('#0f766e')
  const tamanhos = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose === 'maskable' ? '-m' : ''}`)
  expect(tamanhos).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512-m']))
  for (const i of manifest.icons) expect((await request.get(i.src)).ok()).toBe(true)
  expect(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')).toContain('apple-touch-icon')
  expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBeTruthy()
  const ativo = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state)
  expect(['activated', 'activating']).toContain(ativo)
})

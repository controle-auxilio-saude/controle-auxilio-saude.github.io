import { expect, test, type Page } from '@playwright/test'
import { simularSupabase } from './supabase-falso'

/** Limite mensal alterável no próprio mês (D-037). */
const resumo = (page: Page) => page.getByLabel('Resumo do mês')
const campo = (page: Page, rotulo: string) => resumo(page).locator('dl > div', { hasText: rotulo }).first()
async function alterar(page: Page, centavos: string, quando: string) {
  await page.getByRole('button', { name: 'Alterar limite' }).click()
  const folha = page.getByRole('dialog')
  await folha.getByLabel('Limite mensal').fill(centavos)
  await folha.getByRole('radio', { name: quando }).click()
  await folha.getByRole('button', { name: 'Salvar limite' }).click()
  await expect(folha).toHaveCount(0)
}

test('alterar o limite só no mês, dele em diante e voltar ao anterior', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await simularSupabase(page)
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaTeste123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })
  await page.goto('./#/mes/2026-05')
  await expect(campo(page, 'Limite mensal vigente')).toContainText('1.300,00')
  await alterar(page, '200000', 'Só neste mês')
  await expect(campo(page, 'Limite mensal vigente')).toContainText('2.000,00')
  if (process.env.PRINTS_DIR) {
    await page.getByRole('button', { name: 'Alterar limite' }).click()
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${process.env.PRINTS_DIR}/limite.png` })
    await page.keyboard.press('Escape')
  }
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(campo(page, 'Limite mensal vigente')).toContainText('1.300,00')
  await alterar(page, '150000', 'Deste mês em diante')
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(campo(page, 'Limite mensal vigente')).toContainText('1.500,00')
  await page.goto('./#/mes/2026-06')
  await page.getByRole('button', { name: 'Alterar limite' }).click()
  await page.getByRole('button', { name: 'Voltar ao valor anterior' }).click()
  await expect(campo(page, 'Limite mensal vigente')).toContainText('1.300,00')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})

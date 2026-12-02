import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { criarUsuario, entrar, pularAssistente, semRolagemHorizontal, temSupabase } from './apoio'

/** Fluxos do dia a dia no motor do Safari (iPhone). */
test.skip(!temSupabase, 'Supabase não configurado (.env/.env.test)')

test('iPhone: lançar para a filha, anexar foto, recebido, exportar e tira-dúvidas', async ({ page }) => {
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 400)))
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await entrar(page, await criarUsuario('Amigo iPhone'))
  await pularAssistente(page)
  await semRolagemHorizontal(page)

  // lançamento rápido com "De quem é?"
  await page.getByRole('button', { name: 'Nova despesa' }).click()
  await page.getByLabel('Quanto você pagou?').fill('25000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'De quem é?' }).getByRole('radio', { name: 'Filha' }).click()
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await page.locator('summary', { hasText: 'Observações e anexos' }).isVisible()
  await page.locator('input[type=file]:not([capture])').setInputFiles('tests/fixtures/nota-ficticia.png')
  await expect(page.getByText('nota-ficticia.png')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 250,00')
  await expect(page.getByLabel('Despesas do mês')).toContainText('Filha')
  await expect(page.getByLabel('Despesas do mês')).toContainText('1 anexos')
  await semRolagemHorizontal(page)

  // recebido
  await page.getByRole('navigation', { name: 'Principal' }).last().getByRole('link', { name: 'Recebidos' }).click()
  await page.getByRole('button', { name: 'Novo' }).click()
  await page.getByLabel('Valor recebido').fill('25000')
  await page.getByLabel('Como recebeu').selectOption('contracheque')
  await page.getByRole('button', { name: 'Salvar recebimento' }).click()
  await expect(page.getByRole('list', { name: 'Recebimentos' })).toContainText('R$ 250,00 · Contracheque')

  // exportação
  await page.goto('./#/mais/exportar')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Excel', exact: true }).first().click()])
  expect(readFileSync((await d.path())!).length).toBeGreaterThan(100)

  // tira-dúvidas
  await page.goto('./#/duvidas')
  await page.getByRole('button', { name: 'Academia é reembolsável?' }).click()
  await expect(page.getByRole('link', { name: 'Ver no documento' }).first()).toBeVisible()
  await semRolagemHorizontal(page)
})

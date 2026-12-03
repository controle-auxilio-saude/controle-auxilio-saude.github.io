import { expect, test } from '@playwright/test'
import { simularSupabase } from './supabase-falso'

/** CPF, CNPJ e data de nascimento inexistentes não são aceitos (Supabase simulado). */
test('formulários recusam CPF, CNPJ e data de nascimento que não existem', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page)
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaTeste123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })

  // titular: CPF com dígito errado
  await page.goto('./#/mais/beneficiarios')
  const cpfTitular = page.getByLabel('CPF (opcional)')
  await cpfTitular.fill('12345678900')
  await expect(cpfTitular).toHaveValue('123.456.789-00') // máscara
  await expect(page.getByText('CPF inválido: confira os números.')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar titular' }).click()
  await expect(page.getByText('Corrija o CPF/CNPJ antes de salvar.')).toBeVisible()
  await cpfTitular.fill('52998224725')
  await expect(page.getByText('CPF inválido: confira os números.')).toHaveCount(0)

  // dependente: CPF todo igual e nascimento no futuro
  await page.getByRole('button', { name: 'Adicionar dependente' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Nome', { exact: true }).fill('Filho Teste')
  await dialogo.getByLabel('CPF').fill('11111111111')
  await dialogo.getByLabel('Data de nascimento').fill('2099-01-01')
  await expect(dialogo.getByText('CPF inválido: confira os números.')).toBeVisible()
  await expect(dialogo.getByText('A data de nascimento não pode ser no futuro.')).toBeVisible()
  await dialogo.getByRole('button', { name: 'Salvar dependente' }).click()
  await expect(page.getByText('Corrija o CPF e a data de nascimento antes de salvar.')).toBeVisible()
  await dialogo.getByLabel('Data de nascimento').fill('1850-01-01')
  await expect(dialogo.getByText(/anterior a 1900/)).toBeVisible()
  await dialogo.getByLabel('CPF').fill('52998224725')
  await dialogo.getByLabel('Data de nascimento').fill('2015-06-10')
  await dialogo.getByRole('button', { name: 'Salvar dependente' }).click()
  await expect(page.getByText('Dependente salvo.')).toBeVisible()

  // prestador: CNPJ inexistente bloqueia o salvamento da despesa
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('10000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Exames', exact: true }).click()
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await page.locator('summary', { hasText: 'Prestador e documento' }).click()
  const doc = page.getByLabel('CPF/CNPJ do prestador')
  await doc.fill('11222333000180')
  await expect(doc).toHaveValue('11.222.333/0001-80')
  await expect(page.getByText('CNPJ inválido: confira os números.')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByText('Corrija o CPF/CNPJ do prestador antes de salvar.')).toBeVisible()
  await doc.fill('11222333000181')
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 100,00')
  expect(naoSimuladas()).toEqual([])
})

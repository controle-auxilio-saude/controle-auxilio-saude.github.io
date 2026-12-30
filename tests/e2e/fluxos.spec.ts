import { expect, test } from '@playwright/test'
import { criarUsuario, entrar, pularAssistente, semRolagemHorizontal, temSupabase } from './apoio'

test.skip(!temSupabase, 'Supabase não configurado (.env/.env.test)')

test.beforeEach(async ({ page }) => {
  await entrar(page, await criarUsuario())
  await pularAssistente(page)
})

test('lançamento rápido em 3 passos e resumo do mês', async ({ page }) => {
  await page.getByRole('button', { name: 'Nova despesa' }).click()
  await page.getByLabel('Quanto você pagou?').fill('200000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Medicamentos' }).click()
  await page.getByRole('button', { name: /Salvar R\$ 2\.000,00/ }).click()
  // mês atual: gasto 2.000, limite padrão 1.300, excedente 700 que não acumula
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 2.000,00')
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 1.300,00')
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 700,00')
  await expect(page.getByText('Não gera crédito nem saldo acumulado').first()).toBeVisible()
  await semRolagemHorizontal(page)

  // formulário completo: checklist da Matriz
  await page.getByRole('button', { name: /Medicamentos/ }).first().click()
  await expect(page.getByText('Documento técnico: Prescrição médica')).toBeVisible()
  await semRolagemHorizontal(page)
})

test('telas principais abrem sem rolagem horizontal', async ({ page }) => {
  for (const rota of ['./#/', './#/graficos', './#/duvidas', './#/mais', './#/mais/beneficiarios', './#/mais/configuracoes', './#/mais/exportar', './#/mais/importar', './#/mais/glosas', './#/mais/perfil', './#/lancar']) {
    await page.goto(rota)
    await expect(page.locator('main h1').first()).toBeVisible()
    await semRolagemHorizontal(page)
  }
})

test('tira-dúvidas: pergunta rápida com citação e "não consta"', async ({ page }) => {
  await page.goto('./#/duvidas')
  await page.getByRole('button', { name: 'Qual o limite mensal?' }).click()
  await expect(page.getByText('Art. 10').first()).toBeVisible()
  await expect(page.getByText('Limite mensal', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Ver no documento' }).first().click()
  await expect(page.getByRole('heading', { name: /IN 334\/2026|Matriz|FAQ/ })).toBeVisible()
  await page.goto('./#/duvidas')
  await page.getByLabel('Sua pergunta').fill('Qual o prazo para recorrer da glosa?')
  await page.getByRole('button', { name: 'Buscar' }).click()
  await expect(page.getByText('Isso não está nos documentos oficiais carregados.')).toBeVisible()
})

test('importar o modelo com 20 linhas fictícias gera 20 despesas', async ({ page }) => {
  await page.goto('./#/mais/importar')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Modelo com 20 exemplos fictícios' }).click()])
  const caminho = await download.path()
  await page.locator('input[type=file]').setInputFiles({ name: 'modelo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: (await import('node:fs')).readFileSync(caminho!) })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Revisar' }).click()
  await expect(page.getByText('20 de 20 linhas serão salvas')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar 20 despesas' }).click()
  await expect(page.getByText('20 despesas importadas.')).toBeVisible()
  await page.goto('./#/graficos')
  await expect(page.getByRole('heading', { name: 'Relatórios' })).toBeVisible()
  // o modelo de exemplo usa datas do ano anterior
  await page.getByRole('combobox', { name: 'Ano', exact: true }).selectOption(String(new Date().getFullYear() - 1))
  await expect(page.getByText(/seu maior gasto foi com/)).toBeVisible()
})

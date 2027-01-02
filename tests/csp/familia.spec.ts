import { expect, test, type Page } from '@playwright/test'
import { corposEnviados, simularSupabase } from './supabase-falso'

/** Vários titulares na mesma conta e a visão Família (D-035), com o Supabase simulado. */
async function entrar(page: Page) {
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaTeste123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })
}

async function lancar(page: Page, para: string, centavos: string, comp: string) {
  await page.goto(`./#/lancar?comp=${comp}`)
  await page.getByRole('radiogroup', { name: 'Lançar para' }).getByRole('radio', { name: para }).click()
  await page.getByLabel('Quanto você pagou?').fill(centavos)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page).toHaveURL(new RegExp(`#/mes/${comp}`))
  await expect(page.getByLabel('Resumo do mês')).toBeVisible() // a tela do mês já carregou
}

const cartao = (page: Page, rotulo: string) => page.getByRole('region', { name: 'Total do ano' }).locator('div', { hasText: rotulo }).first()

test.use({ viewport: { width: 390, height: 844 } })

test('casal: cadastrar a Gleice, lançar para cada um e ver Diogo, Gleice e Família', async ({ page }) => {
  await simularSupabase(page)
  await entrar(page)
  // com um titular só, nada muda: sem seletor de pessoa
  await expect(page.getByRole('radiogroup', { name: 'Mostrar' })).toHaveCount(0)

  // cadastra a Gleice e renomeia o principal para Diogo
  await page.goto('./#/mais/beneficiarios')
  await page.getByRole('button', { name: /Adicionar titular/ }).click()
  await page.getByRole('dialog').getByLabel('Nome').fill('Gleice')
  await page.getByRole('button', { name: 'Cadastrar titular' }).click()
  await expect(page.getByRole('heading', { name: 'Titulares e dependentes' })).toBeVisible()
  await page.getByRole('button', { name: 'Editar Pessoa' }).click()
  await page.getByRole('dialog').getByLabel('Nome').fill('Diogo')
  await page.getByRole('button', { name: 'Salvar titular' }).click()
  await expect(page.getByRole('list', { name: 'Titulares' })).toContainText('Diogo')
  await expect(page.getByRole('list', { name: 'Titulares' })).toContainText('Gleice')

  // lançamentos de maio: Diogo R$ 2.000 (passa do limite), Gleice R$ 500
  await lancar(page, 'Diogo', '200000', '2026-05')
  await lancar(page, 'Gleice', '50000', '2026-05')

  // a despesa foi enviada com o titular certo
  await expect.poll(() => corposEnviados.some((c) => c.includes('/rest/v1/despesas') && c.includes('"valor_pago":500') && /"titular_id":"[0-9a-f-]{36}"/.test(c)), { timeout: 10_000 }).toBe(true)

  await page.goto('./#/?ano=2026')
  const mostrar = page.getByRole('radiogroup', { name: 'Mostrar' })
  await expect(mostrar.getByRole('radio')).toHaveText(['Diogo', 'Gleice', 'Família'])

  // Família: soma dos dois, cada um com o próprio teto de R$ 1.300
  await mostrar.getByRole('radio', { name: 'Família' }).click()
  await expect(cartao(page, 'Gasto no ano')).toContainText('2.500,00')
  await expect(cartao(page, 'Reembolsável')).toContainText('1.800,00')

  await mostrar.getByRole('radio', { name: 'Diogo' }).click()
  await expect(cartao(page, 'Gasto no ano')).toContainText('2.000,00')
  await expect(cartao(page, 'Reembolsável')).toContainText('1.300,00')

  await mostrar.getByRole('radio', { name: 'Gleice' }).click()
  await expect(cartao(page, 'Gasto no ano')).toContainText('500,00')
  await expect(cartao(page, 'Reembolsável')).toContainText('500,00')

  // a escolha vale para as outras telas: o mês mostra só a despesa da Gleice
  await page.goto('./#/mes/2026-05')
  await expect(page.getByRole('list', { name: 'Despesas do mês' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('radiogroup', { name: 'Mostrar' }).getByRole('radio', { name: 'Família' }).click()
  const itens = page.getByRole('list', { name: 'Despesas do mês' }).getByRole('listitem')
  await expect(itens).toHaveCount(2)
  await expect(itens.filter({ hasText: 'Gleice' })).toHaveCount(1)

  // limite de maio só da Gleice: o do Diogo não muda (D-037)
  await page.getByRole('button', { name: 'Alterar limite' }).click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Gleice' }).click()
  await page.getByRole('dialog').getByLabel('Limite mensal').fill('40000')
  await page.getByRole('button', { name: 'Salvar limite' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('Resumo do mês')).toContainText('1.700,00') // 1.300 + 400
  await page.getByRole('button', { name: 'Alterar limite' }).click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Gleice' }).click()
  await page.getByRole('button', { name: 'Voltar ao valor anterior' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('2.600,00')

  // verba extra só da Gleice
  await page.goto('./#/?ano=2026')
  await page.getByRole('radiogroup', { name: 'Mostrar' }).getByRole('radio', { name: 'Família' }).click()
  await page.getByRole('button', { name: 'Aumentar limite de Gleice' }).click()
  await page.getByRole('dialog').getByLabel('Valor extra liberado').fill('20000')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('region', { name: 'Verba extra da PF' })).toContainText(/Verba extra da PF de Gleice em 2026: R\$\s200,00/)
  // Gleice não passou do limite: a verba dela não aumenta o reembolsável da Família
  await expect(cartao(page, 'Reembolsável')).toContainText('1.800,00')

  // recebimento da Gleice
  await page.goto('./#/recebimentos')
  await page.getByRole('button', { name: 'Novo' }).click()
  const folha = page.getByRole('dialog')
  await folha.getByRole('radiogroup', { name: 'De quem é o recebimento?' }).getByRole('radio', { name: 'Gleice' }).click()
  await folha.getByLabel('Valor recebido').fill('50000')
  await folha.getByLabel('Data do recebimento').fill('2026-06-25')
  await folha.getByRole('button', { name: 'Salvar recebimento' }).click()
  await expect(folha).toHaveCount(0)
  await page.getByLabel('Ano', { exact: true }).selectOption('2026')
  const mostrarReceb = page.getByRole('radiogroup', { name: 'Mostrar' })
  await mostrarReceb.getByRole('radio', { name: 'Diogo' }).click()
  await expect(page.getByRole('list', { name: 'Recebimentos' })).toHaveCount(0)
  await mostrarReceb.getByRole('radio', { name: 'Gleice' }).click()
  await expect(page.getByRole('list', { name: 'Recebimentos' }).getByRole('listitem')).toHaveCount(1)

  // "Falta a receber" = reembolsável − recebido, para cada pessoa e para a Família (D-036)
  await page.goto('./#/recebimentos')
  await page.getByLabel('Ano', { exact: true }).selectOption('2026')
  await page.getByRole('button', { name: /^Editar recebimento/ }).click()
  await page.getByRole('dialog').getByLabel('Valor recebido').fill('32000')
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar recebimento' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('./#/?ano=2026')
  for (const [pessoa, saldo] of [['Gleice', '180,00'], ['Diogo', '1.300,00'], ['Família', '1.480,00']]) {
    await page.getByRole('radiogroup', { name: 'Mostrar' }).getByRole('radio', { name: pessoa }).click()
    await expect(cartao(page, 'Falta a receber')).toContainText(saldo)
  }

  // nome do total editável
  await page.goto('./#/mais/beneficiarios')
  await page.getByLabel('Nome do total de todos').fill('Casa')
  await page.getByRole('button', { name: 'Salvar nome' }).click()
  await page.goto('./#/graficos')
  await expect(page.getByRole('radiogroup', { name: 'Mostrar' }).getByRole('radio')).toHaveText(['Diogo', 'Gleice', 'Casa'])

  // nenhuma tela com rolagem lateral no celular
  for (const rota of ['./#/', './#/lancar', './#/recebimentos', './#/graficos', './#/mais/beneficiarios', './#/mais/exportar']) {
    await page.goto(rota)
    await expect(page.locator('main h1').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), rota).toBeLessThanOrEqual(1)
  }
})

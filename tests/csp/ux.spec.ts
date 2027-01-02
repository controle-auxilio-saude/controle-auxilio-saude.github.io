import { expect, test, type Page } from '@playwright/test'
import { simularSupabase } from './supabase-falso'

/** Retorno de UX dos testadores (Supabase simulado). */
async function entrar(page: Page) {
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaTeste123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })
}
const semRolagemLateral = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)

for (const [nome, viewport] of [['celular', { width: 390, height: 844 }], ['celular pequeno', { width: 360, height: 740 }], ['computador', { width: 1440, height: 900 }]] as const) {
  test.describe(nome, () => {
    test.use({ viewport })

    test('início: título em maiúsculas com o ano ao lado, 5 cartões, dica junto dos meses, sem gráfico/tabela', async ({ page }) => {
      const naoSimuladas = await simularSupabase(page)
      await entrar(page)
      const titulo = page.getByRole('heading', { name: 'Controle anual' })
      await expect(titulo).toHaveCSS('text-transform', 'uppercase')
      // ano ao lado do título (mesma linha)
      const seletor = page.getByRole('group', { name: 'Ano' })
      const [bt, bs] = [await titulo.boundingBox(), await seletor.boundingBox()]
      expect(Math.abs(bt!.y + bt!.height / 2 - (bs!.y + bs!.height / 2))).toBeLessThan(30)
      // 5 cartões ocupando linhas inteiras
      const cartoes = page.getByLabel('Total do ano').locator(':scope > div')
      await expect(cartoes).toHaveCount(5)
      const caixas = await cartoes.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))
      const linhas = new Set(caixas.map((y) => Math.round(y)))
      expect(linhas.size).toBe(nome.startsWith('celular') ? 3 : 1)
      // dica em destaque imediatamente antes da grade de meses
      const dica = page.getByText('Toque em um mês para lançar e ver as notas.')
      await expect(dica).toBeVisible()
      const [bd, bg] = [await dica.boundingBox(), await page.getByRole('list', { name: /Meses de/ }).boundingBox()]
      expect(bg!.y - (bd!.y + bd!.height)).toBeLessThan(24)
      // gráfico e tabela saíram do início; atalho para Relatórios
      await expect(page.getByRole('heading', { name: /Gráfico/ })).toHaveCount(0)
      await expect(page.getByText(/Limite adicional/)).toHaveCount(0)
      await page.getByRole('link', { name: /Gráficos e Tabela de/ }).click()
      await expect(page.getByRole('tab', { name: 'Ano a ano' })).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('heading', { name: /Tabela de/ })).toBeVisible()
      await semRolagemLateral(page)
      await page.getByRole('tab', { name: 'Painel' }).click()
      await expect(page.getByText(/Toque em uma fatia ou barra/)).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Principal' }).last().getByRole('link', { name: 'Relatórios' })).toBeVisible()
      expect(naoSimuladas()).toEqual([])
    })

    test('mês: botão "Voltar para o ano" separado das setas de troca de mês', async ({ page }) => {
      await simularSupabase(page)
      await entrar(page)
      await page.getByRole('link', { name: /^Março:/ }).click()
      const voltar = page.getByRole('link', { name: /Voltar para \d{4}/ })
      const anterior = page.getByRole('button', { name: 'Mês anterior' })
      const [bv, ba] = [await voltar.boundingBox(), await anterior.boundingBox()]
      expect(bv!.y + bv!.height).toBeLessThanOrEqual(ba!.y) // fica acima, em outra linha
      await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('text-transform', 'uppercase')
      await expect(voltar).toHaveCSS('text-transform', 'uppercase')
      await voltar.click()
      await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible()
      await semRolagemLateral(page)
    })

    test('lançar: voltar no título em todos os passos, resumo no passo 3, cartões maiores e data futura bloqueada', async ({ page }) => {
      await simularSupabase(page)
      await entrar(page)
      await page.goto('./#/lancar')
      await expect(page.getByRole('heading', { name: 'Lançar despesa' })).toHaveCSS('text-transform', 'uppercase')
      await page.getByLabel('Quanto você pagou?').fill('50000')
      await page.getByRole('button', { name: 'Continuar' }).click()
      // passo 2: resumo do valor, voltar no título e botão Voltar com contorno
      await expect(page.getByText('Passo 2 de 3')).toBeVisible()
      await expect(page.getByText('R$ 500,00')).toBeVisible()
      const cartao = page.getByRole('button', { name: 'Medicamentos', exact: true })
      expect((await cartao.boundingBox())!.height).toBeGreaterThanOrEqual(128)
      await page.getByRole('button', { name: 'Voltar ao passo 1' }).click()
      await expect(page.getByText('Passo 1 de 3')).toBeVisible()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await expect(page.getByRole('button', { name: 'Voltar', exact: true })).toHaveClass(/bg-primary\/15/)
      await expect(page.getByRole('button', { name: 'Voltar', exact: true })).toHaveCSS('font-weight', '700')
      await cartao.click()
      // passo 3: resumo "R$ 500,00 em Medicamentos"
      await expect(page.getByText('Passo 3 de 3')).toBeVisible()
      await expect(page.getByText(/R\$ 500,00\s*em\s*Medicamentos/)).toBeVisible()
      // despesa futura é aceita (ex.: consulta já marcada)
      await page.getByLabel('Data da despesa').fill('2099-01-01')
      await expect(page.getByText(/não pode ser no futuro/)).toHaveCount(0)
      await expect(page.getByRole('button', { name: /^Salvar R\$/ })).toBeEnabled()
      await page.getByRole('button', { name: 'Voltar ao passo 2' }).click()
      await expect(page.getByText('Passo 2 de 3')).toBeVisible()
      await semRolagemLateral(page)
    })

    test('início: aumentar o limite reembolsável com a verba extra da PF', async ({ page }) => {
      await simularSupabase(page)
      await entrar(page)
      const secao = page.getByRole('region', { name: 'Verba extra da PF' })
      await expect(secao.getByText('A PF liberou verba extra?')).toBeVisible()
      await secao.getByRole('button', { name: 'Aumentar limite' }).click()
      const folha = page.getByRole('dialog')
      await expect(folha.getByText(/cobrir o que passou do limite nos meses do mesmo ano/)).toBeVisible()
      await folha.getByLabel('Valor extra liberado').fill('75000')
      await folha.getByRole('button', { name: 'Salvar' }).click()
      await expect(secao.getByText(/Verba extra da PF em \d{4}: R\$\s750,00/)).toBeVisible()
      await expect(secao.getByRole('button', { name: 'Alterar' })).toBeVisible()
      await semRolagemLateral(page)
    })

    test('configurações: verba extra da PF explicada em linguagem simples', async ({ page }) => {
      await simularSupabase(page)
      await entrar(page)
      await page.goto('./#/mais/configuracoes')
      await expect(page.getByRole('heading', { name: 'Verba extra da PF (aumento do limite)' })).toBeVisible()
      await expect(page.getByText(/pode liberar no fim do ano uma verba extra por titular/)).toBeVisible()
      await page.getByRole('button', { name: 'Informar' }).first().click()
      await expect(page.getByLabel('Valor extra liberado')).toBeVisible()
      await semRolagemLateral(page)
    })
  })
}

test.describe('nenhuma tela com rolagem lateral no celular pequeno (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 } })
  test('todas as telas principais e os 3 passos do lançamento', async ({ page }) => {
    await simularSupabase(page)
    await entrar(page)
    for (const rota of ['./#/', './#/mes/2026-03', './#/recebimentos', './#/graficos', './#/graficos?aba=ano', './#/duvidas', './#/mais', './#/mais/beneficiarios', './#/mais/configuracoes', './#/mais/exportar', './#/mais/importar', './#/mais/glosas', './#/mais/perfil', './#/privacidade', './#/lote?comp=2026-03']) {
      await page.goto(rota)
      await expect(page.locator('main h1').first()).toBeVisible()
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sobra, rota).toBeLessThanOrEqual(1)
    }
    await page.goto('./#/lancar')
    await page.getByLabel('Quanto você pagou?').fill('50000')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await semRolagemLateral(page)
    await page.getByRole('button', { name: 'Medicamentos', exact: true }).click()
    await semRolagemLateral(page)
    await page.getByRole('button', { name: /Mais detalhes/ }).click()
    await semRolagemLateral(page)
  })
})

test.describe('relatórios ligados ao que foi lançado e recebido', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('solicitado soma as despesas lançadas e reembolsado soma a tela Recebidos', async ({ page }) => {
    await simularSupabase(page)
    await entrar(page)
    const ano = new Date().getFullYear()
    const comp = `${ano}-01`
    // despesa de R$ 500,00 em janeiro, pelo lançamento rápido
    await page.goto(`./#/lancar?comp=${comp}`)
    await page.getByLabel('Quanto você pagou?').fill('50000')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByRole('button', { name: 'Medicamentos', exact: true }).click()
    await page.getByRole('button', { name: /^Salvar R\$/ }).click()
    await expect(page).toHaveURL(new RegExp(`#/mes/${comp}`))
    // recebimento de R$ 320,00 referente a janeiro
    await page.goto('./#/recebimentos')
    await page.getByRole('button', { name: 'Novo' }).click()
    const folha = page.getByRole('dialog')
    await folha.getByLabel('Valor recebido').fill('32000')
    await folha.getByLabel('Referente às despesas de (opcional)').fill(comp)
    await folha.getByRole('button', { name: 'Salvar recebimento' }).click()
    await expect(folha).toHaveCount(0)
    // painel dos Relatórios, filtrado em janeiro
    await page.goto('./#/graficos')
    await page.getByLabel('Mês').selectOption('1')
    const totais = page.getByRole('region', { name: 'Totais' })
    await expect(totais.locator('div', { hasText: 'Solicitado' }).last()).toContainText('500,00')
    await expect(totais.locator('div', { hasText: 'Reembolsado' }).last()).toContainText('320,00')
    await expect(page.getByText(/Reembolsado: a soma da tela Recebidos/)).toBeVisible()
    // ano a ano: no celular, o cartão de janeiro traz a despesa lançada
    await page.getByRole('tab', { name: 'Ano a ano' }).click()
    await expect(page.getByRole('list', { name: `Meses de ${ano}` }).getByRole('listitem').first()).toContainText('500,00')
  })
})

test('cursor de mãozinha no botão + e nos botões clicáveis', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await simularSupabase(page)
  await entrar(page)
  await expect(page.getByRole('button', { name: 'Nova despesa' })).toHaveCSS('cursor', 'pointer')
  await page.goto('./#/lancar')
  await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCSS('cursor', 'not-allowed') // desabilitado sem valor
  await page.getByLabel('Quanto você pagou?').fill('5000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('button', { name: 'Medicamentos', exact: true })).toHaveCSS('cursor', 'pointer')
})

test.describe('explicação "i" nos cartões do Início', () => {
  test('computador: abre ao passar o mouse', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await simularSupabase(page)
    await entrar(page)
    for (const [rotulo, trecho] of [['Gasto no ano', /valor pago em todas/], ['Reembolsável', /cabe no limite/], ['Excedente', /passou do limite mensal/], ['Recebido', /tela Recebidos/], ['Falta a receber', /menos o que você já recebeu/]] as const) {
      await page.getByRole('button', { name: `O que é ${rotulo}?` }).hover()
      await expect(page.getByText(trecho)).toBeVisible()
    }
    if (process.env.PRINTS_DIR) await page.screenshot({ path: `${process.env.PRINTS_DIR}/i-pc.png` })
  })
  test('celular: abre ao tocar e não cria rolagem lateral', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', baseURL: 'http://localhost:4174' })
    const page = await ctx.newPage()
    await simularSupabase(page)
    await entrar(page)
    await page.getByRole('button', { name: 'O que é Falta a receber?' }).tap()
    await expect(page.getByText(/menos o que você já recebeu/)).toBeVisible()
    await semRolagemLateral(page)
    if (process.env.PRINTS_DIR) await page.screenshot({ path: `${process.env.PRINTS_DIR}/i-cel.png` })
    await ctx.close()
  })
})

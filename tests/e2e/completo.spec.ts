import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { admin, criarUsuario, entrar, pularAssistente, SENHA, semRolagemHorizontal, temSupabase } from './apoio'

/**
 * Bateria ampla dos fluxos do dia a dia. Roda no tamanho de celular (o uso principal); os fluxos
 * básicos rodam também em tablet e desktop (fluxos.spec.ts e auth.spec.ts). Cada teste usa uma
 * conta nova, apagada no final (teardown.ts).
 */
test.skip(!temSupabase, 'Supabase não configurado (.env/.env.test)')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'celular', 'bateria ampla só no celular'))

const ANO = new Date().getFullYear()

async function novoLogado(page: Page) {
  if (process.env.E2E_DEBUG) {
    page.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 300)))
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  }
  const email = await criarUsuario('Amigo Teste')
  await entrar(page, email)
  await pularAssistente(page)
  return email
}

async function lancarRapido(page: Page, centavos: string, categoria: string, data?: string) {
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill(centavos)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: categoria, exact: true }).click()
  if (data) await page.getByLabel('Data da despesa').fill(data)
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page.getByLabel('Resumo do mês')).toBeVisible()
}

const abrirSecao = (page: Page, nome: string) => page.locator('summary', { hasText: nome }).click()

test('valores recebidos: incluir, editar, excluir e desfazer', async ({ page }) => {
  await novoLogado(page)
  await page.goto('./#/')
  // "Recebidos" fica na navegação, logo depois de "Lançar"
  const nav = page.getByRole('navigation', { name: 'Principal' }).last()
  await expect(nav.getByRole('link').nth(1)).toHaveText(/Lançar/)
  await expect(nav.getByRole('link').nth(2)).toHaveText(/Recebidos/)
  await nav.getByRole('link', { name: 'Recebidos' }).click()
  await expect(page.getByText(`Nenhum recebimento em ${ANO}`)).toBeVisible()
  await page.getByRole('button', { name: 'Novo' }).click()
  await page.getByLabel('Valor recebido').fill('130000')
  await page.getByLabel('Data do recebimento').fill(`${ANO}-05-10`)
  await page.getByLabel('Como recebeu').selectOption('ted')
  await page.getByLabel('Referente às despesas de (opcional)').fill(`${ANO}-04`)
  await page.getByRole('button', { name: 'Salvar recebimento' }).click()
  const lista = page.getByRole('list', { name: 'Recebimentos' })
  await expect(lista).toContainText('R$ 1.300,00 · TED')
  await expect(lista).toContainText(`Recebido em 10/05/${ANO}`)
  await expect(lista).toContainText('ref. Abril')
  await expect(page.getByLabel('Resumo dos recebimentos')).toContainText('R$ 1.300,00')
  await semRolagemHorizontal(page)

  // editar a forma
  await page.getByRole('button', { name: /Editar recebimento/ }).click()
  await page.getByLabel('Como recebeu').selectOption('ordem_bancaria')
  await page.getByRole('button', { name: 'Salvar recebimento' }).click()
  await expect(lista).toContainText('Ordem bancária')

  // excluir e desfazer
  await page.getByRole('button', { name: /Excluir recebimento/ }).click()
  await expect(page.getByText(`Nenhum recebimento em ${ANO}`)).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(lista).toContainText('R$ 1.300,00')

  // aparece no Início
  await page.goto('./#/')
  await expect(page.getByLabel('Total do ano')).toContainText('Recebido')
  await expect(page.getByLabel('Total do ano')).toContainText('R$ 1.300,00')
})

test('despesa completa com glosa parcial e PDF da justificativa', async ({ page }) => {
  await novoLogado(page)
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('30000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  await page.getByLabel('Data da despesa').fill(`${ANO}-06-15`)
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await expect(page.getByText('Documento da despesa: Nota fiscal ou equivalente')).toBeVisible()

  await abrirSecao(page, 'Prestador e documento')
  await page.getByLabel('Nome do prestador').fill('Clínica Exemplo Ltda')
  await page.getByLabel('CPF/CNPJ do prestador').fill('11.222.333/0001-81')
  await page.getByLabel('Pessoa física ou jurídica').selectOption('PJ')
  await page.getByLabel('Nº da nota fiscal/recibo').fill('4321')
  await expect(page.getByText(/E1: Se o documento fiscal for emitido por pessoa jurídica/)).toBeVisible()

  await abrirSecao(page, 'Reembolso e situação')
  await page.getByLabel('Situação', { exact: true }).selectOption('analisado')
  await page.getByLabel('Valor solicitado').fill('30000')
  await page.getByLabel('Valor reembolsado').fill('25000')
  await page.getByLabel('Glosa', { exact: true }).selectOption('parcial')
  await expect(page.getByLabel('Valor glosado')).toHaveValue('50,00')
  await page.getByLabel('Motivo da glosa (campo Complemento do portal)').fill('Valor considerado após desconto.')
  await semRolagemHorizontal(page)
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page).toHaveURL(new RegExp(`#/mes/${ANO}-06`))
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 250,00') // reembolsado
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 50,00') // glosado

  await page.goto('./#/mais/glosas')
  await expect(page.getByText('Valor considerado após desconto.')).toBeVisible()
  await page.getByRole('button', { name: 'Gerar justificativa em PDF' }).click()
  await page.getByLabel('Justificativa (fatos, datas, valores, documentos)').fill('O desconto foi aplicado só em parte do serviço, conforme recibo anexo.')
  await page.getByLabel('Local (cidade)').fill('Brasília')
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Gerar PDF' }).click()])
  expect(pdf.suggestedFilename()).toMatch(/^Justificativa_Reembolso_.*\.pdf$/)
  expect(readFileSync((await pdf.path())!).subarray(0, 5).toString()).toBe('%PDF-')
})

test('despesa no exterior converte pelo câmbio', async ({ page }) => {
  await novoLogado(page)
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('100')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await abrirSecao(page, 'Despesa no exterior')
  await page.getByLabel('Despesa no exterior').click()
  await page.getByLabel('Moeda', { exact: true }).fill('usd')
  await page.getByLabel('Valor na moeda original').fill('150')
  await page.getByLabel('Taxa de câmbio (R$ por unidade)').fill('5,20')
  await expect(page.getByLabel('Valor pago')).toHaveValue('780,00')
  await expect(page.getByText(/72\.892\.768\/0001-28/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 780,00')
  await expect(page.getByText('Exterior', { exact: true })).toBeVisible()
})

test('lançamento em lote e texto da Observação', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await novoLogado(page)
  await page.goto(`./#/lote?comp=${ANO}-05`)
  await page.getByLabel('Prestador').fill('Fisio Exemplo')
  await page.getByLabel('Data 1').fill(`${ANO}-05-03`)
  await page.getByLabel('Valor').first().fill('15000')
  await page.getByLabel('Nº do documento').first().fill('101')
  await page.getByRole('button', { name: 'Adicionar nota' }).click()
  await page.getByLabel('Data 2').fill(`${ANO}-05-10`)
  await page.getByLabel('Nº do documento').nth(1).fill('102')
  await expect(page.getByText('Total do lote: R$ 300,00')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar lote' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 300,00')
  await expect(page.getByLabel('Despesas do mês').getByRole('listitem')).toHaveCount(2)

  // gerar o texto da Observação a partir das despesas do mês
  await page.getByRole('button', { name: 'Texto da Observação' }).click()
  await page.getByLabel('Selecionar despesa').first().click()
  await page.getByLabel('Selecionar despesa').nth(1).click()
  await page.getByRole('button', { name: 'Gerar texto (2)' }).click()
  await expect(page.getByRole('dialog').locator('textarea')).toHaveValue(/NF 101 .*NF 102/s)
})

test('editar, excluir com desfazer e navegar entre meses', async ({ page }) => {
  await novoLogado(page)
  await lancarRapido(page, '12345', 'Exames', `${ANO}-03-10`)
  await expect(page).toHaveURL(new RegExp(`#/mes/${ANO}-03`))
  await page.getByRole('button', { name: /Exames/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Editar despesa' })).toBeVisible()
  await page.getByRole('button', { name: 'Excluir despesa' }).click()
  await expect(page.getByText('Nenhuma despesa neste mês')).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 123,45')
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(page).toHaveURL(new RegExp(`#/mes/${ANO}-04`))
  await page.getByRole('button', { name: 'Mês anterior' }).click()
  await expect(page).toHaveURL(new RegExp(`#/mes/${ANO}-03`))
})

test('dependentes: idade do filho e aviso', async ({ page }) => {
  await novoLogado(page)
  await page.goto('./#/mais/beneficiarios')
  await page.getByRole('button', { name: 'Adicionar dependente' }).click()
  const folha = page.getByRole('dialog')
  await folha.getByLabel('Nome', { exact: true }).fill('Filho Exemplo')
  await folha.getByLabel('Tipo').selectOption('filho')
  await folha.getByLabel('Data de nascimento').fill(`${ANO - 22}-01-01`)
  await expect(page.getByText(/precisa ser estudante/)).toBeVisible()
  await page.getByRole('checkbox', { name: 'Estudante de curso reconhecido pelo MEC' }).first().click()
  await expect(page.getByText(/precisa ser estudante/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Salvar dependente' }).click()
  await expect(page.getByText('Filho Exemplo')).toBeVisible()
  // lançar para o dependente
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('5000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Vacinas', exact: true }).click()
  await page.getByRole('radio', { name: 'Filho Exemplo' }).click()
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page.getByLabel('Despesas do mês')).toContainText('Filho Exemplo')
})

test('novo limite a partir de julho muda o cálculo do mês', async ({ page }) => {
  await novoLogado(page)
  await page.goto('./#/mais/configuracoes')
  await page.getByRole('button', { name: 'Novo valor de limite' }).click()
  await page.getByLabel('Valor', { exact: true }).fill('150000')
  await page.getByLabel('Início da vigência').fill(`${ANO}-07-01`)
  await page.getByLabel('Fonte (ato que fixou o valor)').fill('Teste')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText(`a partir de 01/07/${ANO}`)).toBeVisible()
  await lancarRapido(page, '200000', 'Medicamentos', `${ANO}-07-15`)
  const resumo = page.getByLabel('Resumo do mês')
  await expect(resumo).toContainText('R$ 1.500,00')
  await expect(resumo).toContainText('R$ 500,00')
  await lancarRapido(page, '200000', 'Medicamentos', `${ANO}-06-15`)
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 700,00') // junho ainda com 1.300
})

test('exportações e backup baixam arquivos válidos', async ({ page }) => {
  await novoLogado(page)
  await lancarRapido(page, '45000', 'Exames', `${ANO}-02-10`)
  await page.goto('./#/mais/exportar')
  for (const [botao, ext] of [['Excel', '.xlsx'], ['PDF', '.pdf'], ['Word', '.docx'], ['CSV', '.csv']] as const) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: botao, exact: true }).first().click()])
    expect(d.suggestedFilename().endsWith(ext)).toBe(true)
    expect(readFileSync((await d.path())!).length).toBeGreaterThan(100)
  }
  // relatório de IR (segunda seção)
  const ir = page.locator('section', { hasText: 'Relatório para a Declaração de IR' })
  await expect(ir).toContainText('R$ 450,00')
  const [x] = await Promise.all([page.waitForEvent('download'), ir.getByRole('button', { name: 'Excel' }).click()])
  expect(x.suggestedFilename()).toMatch(/relatorio-ir-\d{4}\.xlsx/)
  // tabela anual em Relatórios → Ano a ano
  await page.goto('./#/graficos?aba=ano')
  const [a] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'PDF' }).click()])
  expect(a.suggestedFilename()).toMatch(/controle-anual-\d{4}\.pdf/)
  // backup
  await page.goto('./#/mais/configuracoes')
  const [b] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Fazer backup (.json)' }).click()])
  const json = JSON.parse(readFileSync((await b.path())!, 'utf8'))
  expect(json.app).toBe('controle-despesas-auxilio-saude')
  expect(json.dados.despesas.filter((d: { deleted: boolean }) => !d.deleted)).toHaveLength(1)
})

test('funciona offline e sincroniza quando a internet volta', async ({ page, context }) => {
  const email = await novoLogado(page)
  await page.goto('./#/')
  // abre a tela de lançamento antes (o código da tela fica em cache) e só então corta a internet
  await page.getByRole('button', { name: 'Nova despesa' }).click()
  await expect(page.getByLabel('Quanto você pagou?')).toBeVisible()
  await context.setOffline(true)
  await page.getByLabel('Quanto você pagou?').fill('9990')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Atividade física', exact: true }).click()
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 99,90')
  await expect(page.locator('header').getByText(/Offline/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 1.300,00') // limite padrão disponível offline
  await context.setOffline(false)
  const cli = admin()
  const { data: us } = await cli.auth.admin.listUsers({ perPage: 200 })
  const uid = us.users.find((u) => u.email === email)!.id
  await expect(async () => {
    const { data } = await cli.from('despesas').select('valor_pago').eq('user_id', uid)
    expect((data ?? []).map((d) => Number(d.valor_pago))).toEqual([99.9])
  }).toPass({ timeout: 90_000, intervals: [2000] })
})

test('um usuário não vê as despesas de outro', async ({ page }) => {
  await novoLogado(page)
  await lancarRapido(page, '777700', 'Exames')
  await page.goto('./#/mais/perfil')
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  const outro = await criarUsuario('Outra Pessoa')
  await expect(async () => {
    await page.getByLabel('E-mail').fill(outro)
    await page.getByLabel('Senha', { exact: true }).fill(SENHA)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByText('Passo 1 de 3')).toBeVisible({ timeout: 4000 })
  }).toPass({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Pular assistente' }).click()
  await expect(page.getByLabel('Total do ano')).toContainText('R$ 0,00')
  await expect(page.getByText('R$ 7.777,00')).toHaveCount(0)
})

test('tema escuro e exclusão da conta', async ({ page }) => {
  const email = await novoLogado(page)
  await page.goto('./#/mais/configuracoes')
  await page.getByLabel('Tema').selectOption('escuro')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByLabel('Tema').selectOption('claro')
  await expect(page.locator('html')).not.toHaveClass(/dark/)

  await page.goto('./#/mais/perfil')
  await page.getByRole('button', { name: 'Excluir minha conta e todos os dados' }).click()
  await page.getByRole('dialog').getByLabel('Senha', { exact: true }).fill('errada123')
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.getByText('Senha incorreta.')).toBeVisible()
  await page.getByRole('dialog').getByLabel('Senha', { exact: true }).fill(SENHA)
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.getByText('Sua conta e todos os dados foram excluídos.')).toBeVisible({ timeout: 20_000 })
  const { data } = await admin().auth.admin.listUsers({ perPage: 200 })
  expect(data.users.some((u) => u.email === email)).toBe(false)
})

test('mesma conta em dois aparelhos: o segundo vê tudo e não duplica configurações', async ({ page, browser }) => {
  // aparelho 1 (ex.: computador)
  const email = await novoLogado(page)
  await lancarRapido(page, '61234', 'Plano de saúde/odontológico', `${ANO}-04-05`)
  await page.goto('./#/recebimentos')
  await page.getByRole('button', { name: 'Novo' }).click()
  await page.getByLabel('Valor recebido').fill('50000')
  await page.getByRole('button', { name: 'Salvar recebimento' }).click()
  const cli = admin()
  const { data: us } = await cli.auth.admin.listUsers({ perPage: 200 })
  const uid = us.users.find((u) => u.email === email)!.id
  await expect(async () => {
    expect((await cli.from('despesas').select('id').eq('user_id', uid)).data).toHaveLength(1)
    expect((await cli.from('recebimentos').select('id').eq('user_id', uid)).data).toHaveLength(1)
  }).toPass({ timeout: 30_000 })

  // aparelho 2 (ex.: celular), sem nada em cache
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR' })
  const p2 = await ctx2.newPage()
  await p2.goto(new URL('./#/entrar', page.url()).toString())
  await p2.getByLabel('E-mail').fill(email)
  await p2.getByLabel('Senha', { exact: true }).fill(SENHA)
  await p2.getByRole('button', { name: 'Entrar' }).click()
  await expect(p2.getByRole('heading', { name: 'Controle anual' })).toBeVisible()
  await expect(p2.getByLabel('Total do ano')).toContainText('R$ 612,34', { timeout: 20_000 })
  await expect(p2.getByLabel('Total do ano')).toContainText('R$ 500,00')
  await p2.goto(new URL(`./#/mes/${ANO}-04`, page.url()).toString())
  await expect(p2.getByLabel('Resumo do mês')).toContainText('R$ 1.300,00') // limite veio da nuvem

  // lançamento feito no aparelho 2 chega ao servidor; nada duplicado
  await lancarRapido(p2, '1000', 'Vacinas', `${ANO}-04-06`)
  await expect(async () => {
    expect((await cli.from('despesas').select('id').eq('user_id', uid)).data).toHaveLength(2)
  }).toPass({ timeout: 30_000 })
  for (const t of ['configuracoes', 'titulares', 'limites']) {
    expect((await cli.from(t).select('id').eq('user_id', uid).eq('deleted', false)).data, t).toHaveLength(1)
  }
  await ctx2.close()
})

test('"De quem é?": titular, filho, filha, esposa, mãe e pai, sem duplicar dependente', async ({ page }) => {
  const email = await novoLogado(page)
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('8000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  const grupo = page.getByRole('radiogroup', { name: 'De quem é?' })
  await expect(grupo.getByRole('radio')).toHaveText(['Titular', 'Filho', 'Filha', 'Esposa', 'Mãe', 'Pai'])
  await expect(grupo.getByRole('radio', { name: 'Titular' })).toHaveAttribute('aria-checked', 'true')
  await grupo.getByRole('radio', { name: 'Filha' }).click()
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page.getByLabel('Despesas do mês')).toContainText('Filha')

  // segunda despesa para a mesma filha: reaproveita a dependente
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('5000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Vacinas', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'De quem é?' }).getByRole('radio', { name: 'Filha' }).click()
  await page.getByRole('button', { name: /^Salvar R\$/ }).click()
  await expect(page.getByLabel('Despesas do mês').getByText(/Filha/)).toHaveCount(2)

  // formulário completo: mesma lista
  await page.getByLabel('Despesas do mês').getByRole('button', { name: /Consultas/ }).first().click()
  await expect(page.getByLabel('De quem é?').locator('option')).toHaveText(['Titular', 'Filho', 'Filha', 'Esposa', 'Mãe', 'Pai'])
  await expect(page.getByLabel('De quem é?')).toHaveValue(/^dep:/)

  // no servidor: uma única dependente "Filha", tipo filho (IN 334/2026, art. 5º, II, c)
  const cli = admin()
  const { data: us } = await cli.auth.admin.listUsers({ perPage: 500 })
  const uid = us.users.find((u) => u.email === email)!.id
  await expect(async () => {
    const { data } = await cli.from('dependentes').select('nome, parentesco, tipo').eq('user_id', uid)
    expect(data).toEqual([{ nome: 'Filha', parentesco: 'filha', tipo: 'filho' }])
  }).toPass({ timeout: 30_000 })
})

test('anexo (foto da nota) sobe para a nuvem e abre em outro aparelho', async ({ page, browser }) => {
  const email = await novoLogado(page)
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('4590')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Medicamentos', exact: true }).click()
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await page.locator('input[type=file]:not([capture])').setInputFiles('tests/fixtures/nota-ficticia.png')
  await expect(page.getByText('nota-ficticia.png')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByLabel('Despesas do mês')).toContainText('1 anexos')

  const cli = admin()
  const { data: us } = await cli.auth.admin.listUsers({ perPage: 500 })
  const uid = us.users.find((u) => u.email === email)!.id
  await expect(async () => {
    const { data } = await cli.from('anexos').select('storage_path').eq('user_id', uid)
    expect(data).toHaveLength(1)
    const arq = await cli.storage.from('anexos').download(data![0].storage_path)
    expect(arq.error).toBeNull()
  }).toPass({ timeout: 45_000, intervals: [2000] })

  // outro aparelho abre o anexo (baixa da nuvem)
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const p2 = await ctx2.newPage()
  await p2.goto(new URL('./#/entrar', page.url()).toString())
  await p2.getByLabel('E-mail').fill(email)
  await p2.getByLabel('Senha', { exact: true }).fill(SENHA)
  await p2.getByRole('button', { name: 'Entrar' }).click()
  await expect(p2.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 30_000 })
  await p2.goto(new URL(`./#/mes/${new Date().toISOString().slice(0, 7)}`, page.url()).toString())
  await p2.getByLabel('Despesas do mês').getByRole('button', { name: /Medicamentos/ }).first().click()
  const [popup] = await Promise.all([p2.waitForEvent('popup'), p2.getByRole('button', { name: 'nota-ficticia.png', exact: true }).click()])
  expect(popup.url()).toMatch(/^blob:/)
  await ctx2.close()
})

test('opção "excedente acumula no ano": saldo passa para o mês seguinte', async ({ page }) => {
  await novoLogado(page)
  await lancarRapido(page, '200000', 'Exames', `${ANO}-05-10`)
  await lancarRapido(page, '80000', 'Exames', `${ANO}-06-10`)
  // desligada (padrão da IN): junho reembolsa só os 800
  await expect(page.getByLabel('Resumo do mês')).not.toContainText('Saldo vindo')

  await page.goto('./#/mais/configuracoes')
  await page.getByRole('switch', { name: 'Excedente acumula para os meses seguintes do mesmo ano' }).click()
  await expect(page.getByText(/Modo escolhido por você/).first()).toBeVisible()

  await page.goto(`./#/mes/${ANO}-06`)
  const resumo = page.getByLabel('Resumo do mês')
  await expect(resumo).toContainText('Saldo vindo dos meses anteriores')
  await expect(resumo.locator('div', { hasText: 'Saldo vindo dos meses anteriores' }).last()).toContainText('R$ 700,00')
  await expect(resumo.locator('div', { hasText: /^Reembolsável/ }).last()).toContainText('R$ 1.300,00')
  await expect(resumo.locator('div', { hasText: 'Saldo para o próximo mês' }).last()).toContainText('R$ 200,00')

  await page.goto(`./#/mes/${ANO}-07`)
  await expect(page.getByLabel('Resumo do mês').locator('div', { hasText: /^Reembolsável/ }).last()).toContainText('R$ 200,00')
})

test('casal na mesma conta (D-035): Diogo e Gleice em dois aparelhos, Família soma, nada duplica', async ({ page, browser }) => {
  // aparelho 1: cadastra a Gleice e lança para cada um
  const email = await novoLogado(page)
  await page.goto('./#/mais/beneficiarios')
  await page.getByRole('button', { name: /Adicionar titular/ }).click()
  await page.getByRole('dialog').getByLabel('Nome').fill('Gleice')
  await page.getByRole('button', { name: 'Cadastrar titular' }).click()
  await page.getByRole('button', { name: 'Editar Amigo' }).click()
  await page.getByRole('dialog').getByLabel('Nome').fill('Diogo')
  await page.getByRole('button', { name: 'Salvar titular' }).click()
  await expect(page.getByRole('list', { name: 'Titulares' })).toContainText('Diogo')

  const lancarPara = async (p: Page, para: string, centavos: string) => {
    await p.goto(`./#/lancar?comp=${ANO}-05`)
    await p.getByRole('radiogroup', { name: 'Lançar para' }).getByRole('radio', { name: para }).click()
    await p.getByLabel('Quanto você pagou?').fill(centavos)
    await p.getByRole('button', { name: 'Continuar' }).click()
    await p.getByRole('button', { name: 'Consultas', exact: true }).click()
    await p.getByRole('button', { name: /^Salvar R\$/ }).click()
    await expect(p.getByLabel('Resumo do mês')).toBeVisible()
  }
  await lancarPara(page, 'Diogo', '200000')
  await lancarPara(page, 'Gleice', '50000')

  const cli = admin()
  const { data: us } = await cli.auth.admin.listUsers({ perPage: 200 })
  const uid = us.users.find((u) => u.email === email)!.id
  let idGleice = ''
  await expect(async () => {
    const ts = (await cli.from('titulares').select('id, nome, ordem').eq('user_id', uid).eq('deleted', false)).data ?? []
    expect(ts).toHaveLength(2)
    idGleice = ts.find((t) => t.nome === 'Gleice')!.id
    expect(ts.find((t) => t.nome === 'Diogo')?.ordem).toBe(0)
    const ds = (await cli.from('despesas').select('valor_pago, titular_id').eq('user_id', uid)).data ?? []
    expect(ds).toHaveLength(2)
    expect(ds.find((d) => Number(d.valor_pago) === 500)?.titular_id).toBe(idGleice)
    expect(ds.find((d) => Number(d.valor_pago) === 2000)?.titular_id).not.toBe(idGleice)
  }).toPass({ timeout: 30_000 })

  // limite de maio alterado só para a Gleice, para conferir no outro aparelho (D-037)
  await page.goto(`./#/mes/${ANO}-05`)
  await page.getByRole('button', { name: 'Alterar limite' }).click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Gleice' }).click()
  await page.getByRole('dialog').getByLabel('Limite mensal').fill('40000')
  await page.getByRole('button', { name: 'Salvar limite' }).click()
  await expect(async () => {
    const ls = (await cli.from('limites').select('valor, titular_id, so_mes').eq('user_id', uid).eq('deleted', false)).data ?? []
    expect(ls).toHaveLength(2)
    expect(ls.find((l) => l.so_mes)).toMatchObject({ titular_id: idGleice, so_mes: true })
  }).toPass({ timeout: 30_000 })

  // aparelho 2 (celular da Gleice), sem nada em cache
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR' })
  const p2 = await ctx2.newPage()
  await p2.goto(new URL('./#/entrar', page.url()).toString())
  await p2.getByLabel('E-mail').fill(email)
  await p2.getByLabel('Senha', { exact: true }).fill(SENHA)
  await p2.getByRole('button', { name: 'Entrar' }).click()
  await expect(p2.getByRole('heading', { name: 'Controle anual' })).toBeVisible()
  await p2.goto(new URL(`./#/?ano=${ANO}`, page.url()).toString())
  const mostrar = p2.getByRole('radiogroup', { name: 'Mostrar' })
  await expect(mostrar.getByRole('radio')).toHaveText(['Diogo', 'Gleice', 'Família'], { timeout: 20_000 })
  await mostrar.getByRole('radio', { name: 'Família' }).click()
  await expect(p2.getByLabel('Total do ano')).toContainText('R$ 2.500,00')
  await expect(p2.getByLabel('Total do ano')).toContainText('R$ 1.700,00') // 1.300 do Diogo + 400 da Gleice (limite alterado)
  await mostrar.getByRole('radio', { name: 'Gleice' }).click()
  await expect(p2.getByLabel('Total do ano')).toContainText('R$ 500,00')

  // a Gleice lança pelo celular dela; nada de titular duplicado na nuvem
  await lancarPara(p2, 'Gleice', '10000')
  await expect(async () => {
    expect((await cli.from('despesas').select('id').eq('user_id', uid).eq('titular_id', idGleice)).data).toHaveLength(2)
    expect((await cli.from('titulares').select('id').eq('user_id', uid).eq('deleted', false)).data).toHaveLength(2)
    expect((await cli.from('configuracoes').select('id').eq('user_id', uid).eq('deleted', false)).data).toHaveLength(1)
  }).toPass({ timeout: 30_000 })

  // e o lançamento dela aparece no aparelho 1
  await page.goto(`./#/mes/${ANO}-05`)
  await page.getByRole('radiogroup', { name: 'Mostrar' }).getByRole('radio', { name: 'Família' }).click()
  await page.reload()
  await expect(page.getByRole('list', { name: 'Despesas do mês' }).getByRole('listitem')).toHaveCount(3, { timeout: 30_000 })
  await ctx2.close()
})

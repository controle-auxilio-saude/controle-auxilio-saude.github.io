import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { coletarViolacoes, corposEnviados, simularSupabase } from './supabase-falso'

/** PNG com ruído (> 400 KB) para passar pelo compressor de fotos. */
function pngGrande(): string {
  const w = 700
  const h = 700
  const linhas = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), randomBytes(w * 3)])))
  const crc = (b: Buffer) => {
    let c = ~0
    for (const x of b) {
      c ^= x
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return ~c >>> 0
  }
  const bloco = (t: string, d: Buffer) => {
    const tipo = Buffer.from(t)
    const len = Buffer.alloc(4)
    len.writeUInt32BE(d.length)
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(Buffer.concat([tipo, d])))
    return Buffer.concat([len, tipo, d, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const arq = join(tmpdir(), 'nota-grande.png')
  writeFileSync(arq, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]))
  return arq
}

test('CSP: nenhuma violação nas telas e nas exportações (Supabase simulado)', async ({ page }) => {
  const violacoes = await coletarViolacoes(page)
  const naoSimuladas = await simularSupabase(page)
  if (process.env.CSP_DEBUG) {
    page.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 300)))
    page.on('requestfailed', (r) => console.log('FALHOU', r.method(), r.url().replace(/https:\/\/[a-z0-9]+\.supabase\.co/, 'SUPABASE'), r.failure()?.errorText))
  }

  // a meta existe no build e vem antes dos scripts
  await page.goto('./')
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("script-src 'self'")
  expect(await page.locator('meta[name="referrer"]').getAttribute('content')).toBe('strict-origin-when-cross-origin')

  // cadastro e login
  await page.goto('./#/cadastro')
  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible()
  await page.goto('./#/entrar')
  expect(naoSimuladas()).toEqual([])
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaTeste123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 30_000 })

  // lançamento com foto grande (compressor) e abertura do anexo (blob:)
  await page.goto('./#/lancar')
  await page.getByLabel('Quanto você pagou?').fill('150000')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Consultas', exact: true }).click()
  await page.getByRole('button', { name: /Mais detalhes/ }).click()
  await page.locator('input[type=file]:not([capture])').setInputFiles(pngGrande())
  await expect(page.getByText('nota-grande.png')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByLabel('Resumo do mês')).toContainText('R$ 1.500,00')
  await page.getByLabel('Despesas do mês').getByRole('button', { name: /Consultas/ }).first().click()
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'nota-grande.png', exact: true }).click()])
  expect(popup.url()).toMatch(/^blob:/)
  await popup.close()

  // gráficos, dúvidas e documento
  await page.goto('./#/graficos')
  await expect(page.getByText(/seu maior gasto foi com/)).toBeVisible()
  await page.goto('./#/duvidas')
  await page.getByRole('button', { name: 'Qual o limite mensal?' }).click()
  await page.getByRole('link', { name: 'Ver no documento' }).first().click()
  await expect(page.locator('main h1')).toBeVisible()

  // exportações: Excel, PDF, Word, CSV, ZIP e relatório de IR
  await page.goto('./#/mais/exportar')
  for (const nome of ['Excel', 'PDF', 'Word', 'CSV']) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: nome, exact: true }).first().click()])
    expect(readFileSync((await d.path())!).length).toBeGreaterThan(100)
  }
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /comprovantes \(ZIP\)/ }).click()])
  expect(zip.suggestedFilename()).toMatch(/\.zip$/)
  const ir = page.locator('section', { hasText: 'Relatório para a Declaração de IR' })
  for (const nome of ['PDF', 'Word']) {
    const [d] = await Promise.all([page.waitForEvent('download'), ir.getByRole('button', { name: nome }).click()])
    expect(readFileSync((await d.path())!).length).toBeGreaterThan(100)
  }

  // tabela anual em PDF, importação (modelo), backup
  await page.goto('./#/graficos?aba=ano')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'PDF' }).click()])
  await page.goto('./#/mais/importar')
  const [modelo] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Modelo com 20 exemplos fictícios' }).click()])
  await page.locator('input[type=file]').setInputFiles({ name: 'modelo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: readFileSync((await modelo.path())!) })
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible()
  await page.goto('./#/mais/configuracoes')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Fazer backup (.json)' }).click()])

  // modo IA: a chave fica só no aparelho e nunca vai ao servidor
  const chave = 'sk-ant-chave-de-teste-123456'
  await page.goto('./#/mais/configuracoes')
  await page.locator('label', { hasText: 'Ativar respostas resumidas por IA' }).getByRole('switch').click()
  await expect(page.getByText('A chave fica guardada só neste aparelho e é apagada ao sair. Configure-a em cada aparelho.')).toBeVisible()
  await page.getByLabel('Chave da API (sk-ant-…)').fill(chave)
  await page.getByLabel('Encerrar a sessão após inatividade (minutos)').fill('45') // força um envio da configuração
  await expect.poll(() => corposEnviados.filter((c) => c.includes('/rest/v1/configuracoes')).length, { timeout: 15_000 }).toBeGreaterThan(0)
  expect(corposEnviados.filter((c) => c.includes(chave) || c.includes('chaveIa')), 'a chave não pode ir ao servidor').toEqual([])
  await page.goto('./#/duvidas')
  await page.getByRole('button', { name: 'Qual o limite mensal?' }).click()
  await expect(page.getByRole('button', { name: /Resumir com IA/ })).toBeVisible()

  // glosa e PDF da justificativa
  await page.goto('./#/mais/glosas')
  await expect(page.getByRole('heading', { name: 'Glosas e recursos' })).toBeVisible()

  const lista = await violacoes()
  expect(lista, `Violações de CSP:\n${lista.join('\n')}`).toEqual([])
  expect(naoSimuladas(), 'nenhuma requisição pode chegar ao Supabase real').toEqual([])
})

test('CSP: o detector pega violações (controle do próprio teste)', async ({ page }) => {
  const violacoes = await coletarViolacoes(page)
  await page.goto('./#/entrar')
  // script e conexão de terceiros devem ser bloqueados
  await page.evaluate(() => fetch('https://exemplo-bloqueado.test/x').catch(() => undefined))
  await page.evaluate(() => {
    const s = document.createElement('script')
    s.src = 'https://cdn.jsdelivr.net/npm/qualquer.js'
    document.head.appendChild(s)
  })
  await page.waitForTimeout(500)
  const lista = await violacoes()
  expect(lista.some((v) => v.includes('connect-src'))).toBe(true)
  expect(lista.some((v) => v.includes('script-src'))).toBe(true)
})

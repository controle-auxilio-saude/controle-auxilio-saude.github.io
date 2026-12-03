import { expect, test, type Route } from '@playwright/test'
import { simularSupabase } from './supabase-falso'
import { VERSAO_POLITICA } from '../../src/features/privacidade/textos'

/**
 * Fluxos de autenticação do Lote 3 com o Supabase SIMULADO (nada chega à produção):
 * cadastro com confirmação por código, login de conta não confirmada e troca de senha com a senha atual.
 */
const cors = { 'x-simulado': '1', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'x-supabase-api-version': '2024-01-01' }
const json = (r: Route, corpo: unknown, status = 200) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })
const SENHA_ATUAL = 'SenhaAtual123'

test('cadastro exige 10+ com maiúscula, pede o código do e-mail e entra no app', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page)
  const usuario = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', email: 'novo@exemplo.test', user_metadata: { nome: 'Nova' } as Record<string, unknown>, identities: [] }
  let verificou = ''
  let cadastro: { data?: Record<string, unknown> } = {}
  await page.route(/\/auth\/v1\/signup/, (r) => {
    // o Supabase guarda os metadados enviados no cadastro (inclusive a versão da política aceita)
    cadastro = (r.request().postDataJSON() ?? {}) as typeof cadastro
    Object.assign(usuario.user_metadata, cadastro.data)
    return json(r, usuario) // confirmação ligada: sem sessão
  })
  await page.route(/\/auth\/v1\/resend/, (r) => json(r, {}))
  await page.route(/\/auth\/v1\/verify/, async (r) => {
    verificou = r.request().postData() ?? ''
    const agora = Math.floor(Date.now() / 1000)
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const token = `${b64({ alg: 'HS256' })}.${b64({ sub: usuario.id, exp: agora + 3600, role: 'authenticated', aud: 'authenticated' })}.x`
    return json(r, { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: agora + 3600, refresh_token: 'rt', user: usuario })
  })

  await page.goto('./#/cadastro')
  await expect(page.getByText(/Mínimo de 10 caracteres, com letra minúscula, letra maiúscula e número/)).toBeVisible()
  await page.getByLabel('Nome').fill('Nova Pessoa')
  await page.getByLabel('E-mail').fill('novo@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('senha12345') // sem maiúscula
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Inclua pelo menos uma letra maiúscula (A–Z).')).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill('Senha12345')
  await page.getByLabel('Confirme a senha').fill('Senha12345')
  await page.getByLabel('Consentimento LGPD').click()
  await page.getByLabel('Consentimento transferência internacional').click()
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible()
  await expect(page.getByText('novo@exemplo.test')).toBeVisible()
  await expect(page.getByRole('button', { name: /Reenviar código \(\d+s\)/ })).toBeDisabled()
  await expect(page.getByLabel('Código de confirmação')).toHaveAttribute('autocomplete', 'one-time-code')
  await page.getByLabel('Código de confirmação').fill('123456')
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })
  expect(JSON.parse(verificou)).toMatchObject({ email: 'novo@exemplo.test', token: '123456', type: 'signup' })
  expect(cadastro.data).toMatchObject({ consentimento_lgpd: true, versao_politica: VERSAO_POLITICA })
  expect(naoSimuladas()).toEqual([])
})

test('login de conta não confirmada leva à tela do código', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page)
  await page.route(/\/auth\/v1\/token/, (r) => json(r, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }, 400))
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('pendente@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('Qualquer123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible()
  await expect(page.getByText('pendente@exemplo.test')).toBeVisible()
  expect(naoSimuladas()).toEqual([])
})

test('troca de senha pede a senha atual e reautentica antes', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page)
  const senhasTentadas: string[] = []
  let novaSenhaEnviada = ''
  // login inicial (simulação padrão) e depois a reautenticação: só aceita a senha atual correta
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('teste@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill(SENHA_ATUAL)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })

  await page.route(/\/auth\/v1\/token/, async (r) => {
    const corpo = JSON.parse(r.request().postData() ?? '{}') as { password?: string }
    senhasTentadas.push(corpo.password ?? '')
    if (corpo.password !== SENHA_ATUAL) return json(r, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
    return r.fallback()
  })
  await page.route(/\/auth\/v1\/user/, async (r) => {
    if (r.request().method() === 'PUT') novaSenhaEnviada = (JSON.parse(r.request().postData() ?? '{}') as { password?: string }).password ?? ''
    return r.fallback()
  })

  await page.goto('./#/mais/perfil')
  const nova = page.getByLabel('Nova senha', { exact: true })
  await nova.fill('NovaSenha2026')
  await page.getByLabel('Confirme a nova senha').fill('NovaSenha2026')
  await expect(page.getByRole('button', { name: 'Alterar senha' })).toBeDisabled() // falta a senha atual
  await page.getByLabel('Senha atual').fill('errada')
  await page.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(page.getByText('Não foi possível confirmar a senha atual.')).toBeVisible()
  expect(novaSenhaEnviada).toBe('') // não trocou

  await page.getByLabel('Senha atual').fill(SENHA_ATUAL)
  await page.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(page.getByText('Senha alterada.')).toBeVisible()
  expect(senhasTentadas).toEqual(['errada', SENHA_ATUAL])
  expect(novaSenhaEnviada).toBe('NovaSenha2026')
  expect(naoSimuladas()).toEqual([])
})

test('conta antiga: pede o aceite da política nova; sem aceitar, só política, backup e exclusão', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page, { politicaAceita: false })
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill('antigo@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('SenhaAntiga1')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Atualizamos a Política de Privacidade' })).toBeVisible({ timeout: 20_000 })
  // sem aceitar: não entra no app, mas lê a política e acessa backup/exclusão
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Atualizamos a Política de Privacidade' })).toBeVisible()
  await page.getByRole('link', { name: 'Ler a Política de Privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Política de Privacidade' })).toBeVisible()
  await expect(page.getByText('Estados Unidos').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'diogo40123@gmail.com' }).first()).toHaveAttribute('href', 'mailto:diogo40123@gmail.com')
  await page.goto('./#/mais/perfil')
  await expect(page.getByRole('button', { name: 'Excluir minha conta e todos os dados' })).toBeVisible()
  // aceitar
  await page.goto('./#/')
  const botao = page.getByRole('button', { name: 'Concordo e quero continuar' })
  await page.getByLabel('Consentimento LGPD').click()
  await expect(botao).toBeDisabled() // falta a transferência internacional
  await page.getByLabel('Consentimento transferência internacional').click()
  await botao.click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 20_000 })
  expect(naoSimuladas()).toEqual([])
})

test('política acessível sem login e pelo rodapé; cadastro exige os dois consentimentos', async ({ page }) => {
  const naoSimuladas = await simularSupabase(page)
  await page.goto('./#/cadastro')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Política de Privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Política de Privacidade' })).toBeVisible()
  await page.goto('./#/cadastro')
  await page.getByLabel('Nome').fill('Fulano')
  await page.getByLabel('E-mail').fill('fulano@exemplo.test')
  await page.getByLabel('Senha', { exact: true }).fill('Senha12345')
  await page.getByLabel('Confirme a senha').fill('Senha12345')
  await page.getByLabel('Consentimento LGPD').click()
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('É preciso concordar com o armazenamento dos dados nos Estados Unidos para usar o app.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ler a Política de Privacidade' })).toBeVisible()
  expect(naoSimuladas()).toEqual([])
})

import { expect, test } from '@playwright/test'
import { admin, emailTeste, pularAssistente, SENHA, semRolagemHorizontal, temSupabase } from './apoio'

test.skip(!temSupabase, 'Supabase não configurado (.env/.env.test)')

test('cadastro → assistente → sair → login → recuperação de senha', async ({ page }) => {
  const email = emailTeste('cadastro')

  // Cadastro: só nome, e-mail, senha + confirmação e consentimento
  await page.goto('./')
  await expect(page).toHaveURL(/#\/entrar/)
  await page.getByRole('link', { name: 'Criar conta' }).click()
  await expect(page.getByText('Aplicativo independente, sem vínculo com a Polícia Federal').first()).toBeVisible()
  await semRolagemHorizontal(page)
  await page.getByLabel('Nome').fill('Pessoa E2E')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill('fraca')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Use pelo menos 10 caracteres.')).toBeVisible()
  await expect(page.getByText('É preciso autorizar o tratamento dos dados')).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill(SENHA)
  await page.getByLabel('Confirme a senha').fill(SENHA)
  await page.getByLabel('Consentimento LGPD').click()
  await page.getByLabel('Consentimento transferência internacional').click()
  await page.getByRole('button', { name: 'Criar conta' }).click()

  // Conta ativa na hora (D-011): vai direto ao assistente de primeiro uso
  await pularAssistente(page)
  await semRolagemHorizontal(page)

  // Sair
  await page.goto('./#/mais/perfil')
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()

  // Login com senha errada: mensagem genérica
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill('SenhaErrada1')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()

  // Recuperação de senha: o envio do e-mail é interceptado; o código vem da API administrativa
  // (equivale a ler o código no e-mail — ver README, "Testes").
  await page.route('**/auth/v1/recover**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await page.getByRole('link', { name: 'Esqueci a senha' }).click()
  await expect(page.getByRole('heading', { name: 'Recuperar senha' })).toBeVisible()
  await page.getByLabel('E-mail').fill(email)
  await page.getByRole('button', { name: 'Enviar código' }).click()
  await expect(page.getByRole('button', { name: /Reenviar código \(\d+s\)/ })).toBeDisabled()
  const { data, error } = await admin().auth.admin.generateLink({ type: 'recovery', email })
  expect(error).toBeNull()
  await page.getByLabel('Código recebido por e-mail').fill(data.properties!.email_otp)
  await page.getByLabel('Nova senha', { exact: true }).fill('NovaSenha456')
  await page.getByLabel('Confirme a nova senha').fill('NovaSenha456')
  await page.getByRole('button', { name: 'Salvar nova senha' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 30_000 })

  // Login com a nova senha
  await page.goto('./#/mais/perfil')
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  // a tela de login pode remontar logo após o "Sair"; repete até o login concluir
  await expect(async () => {
    await page.getByLabel('E-mail').fill(email)
    await page.getByLabel('Senha', { exact: true }).fill('NovaSenha456')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 4000 })
  }).toPass({ timeout: 30_000 })
})

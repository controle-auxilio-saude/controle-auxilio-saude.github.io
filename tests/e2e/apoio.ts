import { createClient } from '@supabase/supabase-js'
import { expect, type Page } from '@playwright/test'
import { carregarEnv } from '../env'
import { VERSAO_POLITICA } from '../../src/features/privacidade/textos'

const env = carregarEnv()
export const temSupabase = Boolean(env.VITE_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
export const admin = () => createClient(env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
export const SENHA = 'SenhaE2e123'
export const emailTeste = (rotulo: string) => `e2e-${rotulo}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`

/** Cria um usuário já ativo (via chave administrativa) para os fluxos que não testam o cadastro. */
export async function criarUsuario(nome = 'Pessoa Teste') {
  const email = emailTeste('fluxo')
  const { error } = await admin().auth.admin.createUser({ email, password: SENHA, email_confirm: true, user_metadata: { nome, consentimento_lgpd: true, versao_politica: VERSAO_POLITICA } })
  if (error) throw error
  return email
}

export async function entrar(page: Page, email: string, senha = SENHA) {
  await page.goto('./#/entrar')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export async function pularAssistente(page: Page) {
  // login pode levar alguns segundos quando o servidor está ocupado
  await expect(page.getByText('Passo 1 de 3')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Pular assistente' }).click()
  await expect(page.getByRole('heading', { name: 'Controle anual' })).toBeVisible({ timeout: 30_000 })
}

/** Nenhuma tela pode ter rolagem horizontal. */
export async function semRolagemHorizontal(page: Page) {
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(largura).toBeLessThanOrEqual(1)
}

import type { Page, Route } from '@playwright/test'
import { VERSAO_POLITICA } from '../../src/features/privacidade/textos'

/**
 * Simula o Supabase (Auth, REST e Storage) para testes que não podem tocar o projeto real.
 * Retorna uma função que lista respostas que NÃO vieram da simulação (deve ser vazia).
 */
export const corposEnviados: string[] = []

export async function simularSupabase(page: Page, opcoes: { politicaAceita?: boolean } = {}): Promise<() => string[]> {
  const escaparam: string[] = []
  page.on('response', (resp) => {
    if (/\.supabase\.co\//.test(resp.url()) && !resp.request().method().startsWith('OPTIONS') && resp.headers()['x-simulado'] !== '1') {
      escaparam.push(`${resp.request().method()} ${new URL(resp.url()).pathname} → ${resp.status()}`)
    }
  })
  const uid = '00000000-0000-4000-8000-000000000001'
  const agora = Math.floor(Date.now() / 1000)
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', aud: 'authenticated', exp: agora + 3600, iat: agora, email: 'teste@exemplo.test' })}.assinatura`
  const usuario = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'teste@exemplo.test', app_metadata: { provider: 'email' }, user_metadata: { nome: 'Pessoa Teste', ...(opcoes.politicaAceita === false ? {} : { versao_politica: VERSAO_POLITICA }) } as Record<string, unknown>, created_at: new Date().toISOString() }
  const perfil = { id: uid, nome: 'Pessoa Teste', email: 'teste@exemplo.test', consentimento_lgpd_em: new Date().toISOString(), onboarding_concluido: true, updated_at: new Date().toISOString() }
  // cabeçalhos CORS: o WebKit os exige também em respostas simuladas
  const cors = { 'x-simulado': '1', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD', 'access-control-expose-headers': '*' }
  const json = (r: Route, corpo: unknown, status = 200) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })

  await page.route(/\.supabase\.co\//, async (r) => {
    const req = r.request()
    const url = new URL(req.url())
    const metodo = req.method()
    if (req.postData()) corposEnviados.push(`${metodo} ${url.pathname} ${req.postData()}`)
    if (metodo === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (url.pathname.startsWith('/auth/v1/token')) return json(r, { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: agora + 3600, refresh_token: 'rt-falso', user: usuario })
    if (url.pathname.startsWith('/auth/v1/user')) {
      if (metodo === 'PUT') {
        const corpo = (req.postDataJSON() ?? {}) as { data?: Record<string, unknown> }
        if (corpo.data) usuario.user_metadata = { ...usuario.user_metadata, ...corpo.data }
      }
      return json(r, usuario)
    }
    if (url.pathname.startsWith('/auth/v1/logout')) return r.fulfill({ status: 204, headers: cors })
    if (url.pathname.startsWith('/auth/v1/')) return json(r, {})
    if (url.pathname.startsWith('/storage/v1/')) return json(r, metodo === 'DELETE' ? [] : { Key: url.pathname, Id: 'x' })
    if (url.pathname.startsWith('/rest/v1/')) {
      const tabela = url.pathname.split('/')[3]
      const objeto = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      if (metodo === 'GET' || metodo === 'HEAD') {
        if (tabela === 'perfis') return json(r, objeto ? perfil : [perfil])
        return objeto ? json(r, null, 406) : json(r, [])
      }
      // POST (upsert) / PATCH: devolve o que recebeu, com updated_at do "servidor"
      let corpo: unknown = []
      try {
        corpo = req.postDataJSON()
      } catch {
        corpo = []
      }
      const linhas = (Array.isArray(corpo) ? corpo : [corpo]).map((l) => ({ ...(l as object), updated_at: new Date().toISOString() }))
      if (tabela === 'perfis') return json(r, objeto ? { ...perfil, ...(linhas[0] as object) } : [{ ...perfil, ...(linhas[0] as object) }])
      return json(r, objeto ? linhas[0] : linhas)
    }
    return json(r, {})
  })
  return () => escaparam
}

/** Registra violações de CSP (evento do navegador e mensagens do console). */
export async function coletarViolacoes(page: Page): Promise<() => Promise<string[]>> {
  const doConsole: string[] = []
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) doConsole.push(m.text())
  })
  page.on('popup', (p) => p.on('console', (m) => /Content Security Policy/i.test(m.text()) && doConsole.push(`[popup] ${m.text()}`)))
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] }
    w.__csp = []
    document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.violatedDirective} → ${e.blockedURI}`))
  })
  return async () => [...doConsole, ...(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp ?? []).catch(() => []))]
}

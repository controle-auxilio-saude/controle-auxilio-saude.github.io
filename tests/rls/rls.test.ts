/**
 * Teste automatizado das políticas RLS no projeto Supabase configurado (.env + .env.test).
 * Cria dois usuários de teste, verifica que um não lê, altera nem apaga os dados do outro
 * (tabelas e bucket de anexos) e remove os usuários ao final.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { carregarEnv } from '../env'

const env = carregarEnv()
const URL = env.VITE_SUPABASE_URL
const ANON = env.VITE_SUPABASE_ANON_KEY
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY
const temAmbiente = Boolean(URL && ANON && SERVICE)

const admin = temAmbiente ? createClient(URL, SERVICE, { auth: { persistSession: false } }) : (null as unknown as SupabaseClient)
const senha = 'SenhaTeste123'

async function criarUsuario(nome: string) {
  const email = `rls-${nome}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } })
  if (error) throw error
  const cli = createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await cli.auth.signInWithPassword({ email, password: senha })
  if (login.error) throw login.error
  return { id: data.user!.id, cli }
}

describe.skipIf(!temAmbiente)('RLS: cada usuário vê só os próprios dados', () => {
  let a: Awaited<ReturnType<typeof criarUsuario>>
  let b: Awaited<ReturnType<typeof criarUsuario>>
  const despesaA = crypto.randomUUID()
  const depA = crypto.randomUUID()

  beforeAll(async () => {
    a = await criarUsuario('a')
    b = await criarUsuario('b')
    expect((await a.cli.from('dependentes').insert({ id: depA, nome: 'Dependente de A', tipo: 'filho' })).error).toBeNull()
    expect(
      (await a.cli.from('despesas').insert({ id: despesaA, data_despesa: '2026-05-10', competencia: '2026-05', categoria: 'consultas', valor_pago: 300, beneficiario_id: depA })).error,
    ).toBeNull()
    expect((await a.cli.from('limites').insert({ valor: 1300, inicio_vigencia: '2026-04-06' })).error).toBeNull()
    expect((await a.cli.from('recebimentos').insert({ valor: 1300, data_recebimento: '2026-05-10', forma: 'contracheque' })).error).toBeNull()
    expect((await a.cli.storage.from('anexos').upload(`${a.id}/${despesaA}/nota.png`, new Blob(['nota fiscal ficticia'], { type: 'image/png' }), { contentType: 'image/png' })).error).toBeNull()
  }, 60_000)

  afterAll(async () => {
    if (!temAmbiente) return
    for (const u of [a, b].filter(Boolean)) {
      const { data } = await admin.storage.from('anexos').list(`${u.id}/${despesaA}`)
      if (data?.length) await admin.storage.from('anexos').remove(data.map((f) => `${u.id}/${despesaA}/${f.name}`))
      await admin.auth.admin.deleteUser(u.id)
    }
  }, 60_000)

  it('o dono lê os próprios dados', async () => {
    expect((await a.cli.from('despesas').select('id')).data).toHaveLength(1)
    expect((await a.cli.from('perfis').select('nome')).data?.[0]?.nome).toBe('a')
  })

  it.each(['despesas', 'dependentes', 'limites', 'perfis', 'titulares', 'anexos', 'limites_adicionais', 'configuracoes', 'modelos_mapeamento', 'recebimentos'])(
    'outro usuário não enxerga nada em %s de A',
    async (tabela) => {
      const { data, error } = await b.cli.from(tabela).select('*')
      expect(error).toBeNull()
      const deA = (data ?? []).filter((r: Record<string, unknown>) => r.user_id === a.id || r.id === a.id)
      expect(deA).toHaveLength(0)
    },
  )

  it('outro usuário não altera nem apaga a despesa de A', async () => {
    const upd = await b.cli.from('despesas').update({ valor_pago: 1 }).eq('id', despesaA).select()
    expect(upd.data ?? []).toHaveLength(0)
    const del = await b.cli.from('despesas').delete().eq('id', despesaA).select()
    expect(del.data ?? []).toHaveLength(0)
    const conferir = await a.cli.from('despesas').select('valor_pago').eq('id', despesaA).single()
    expect(Number(conferir.data?.valor_pago)).toBe(300)
  })

  it('recebimentos: o dono vê o seu e o outro usuário não altera', async () => {
    expect((await a.cli.from('recebimentos').select('valor')).data).toHaveLength(1)
    expect((await b.cli.from('recebimentos').update({ valor: 1 }).eq('user_id', a.id).select()).data ?? []).toHaveLength(0)
    expect((await b.cli.from('recebimentos').insert({ user_id: a.id, valor: 1, data_recebimento: '2026-05-10', forma: 'ted' })).error).not.toBeNull()
    expect((await a.cli.from('recebimentos').insert({ valor: 1, data_recebimento: '2026-05-10', forma: 'pix' })).error).not.toBeNull() // forma inválida
  })

  it('perfis: o dono altera só nome e onboarding_concluido (migração 20261203000000)', async () => {
    expect((await a.cli.from('perfis').update({ nome: 'a2' }).eq('id', a.id).select('nome')).data?.[0]?.nome).toBe('a2')
    expect((await a.cli.from('perfis').update({ onboarding_concluido: true }).eq('id', a.id)).error).toBeNull()
    expect((await a.cli.from('perfis').update({ email: 'outro@example.com' }).eq('id', a.id)).error).not.toBeNull()
    expect((await a.cli.from('perfis').update({ consentimento_lgpd_em: null }).eq('id', a.id)).error).not.toBeNull()
    await a.cli.from('perfis').update({ nome: 'a' }).eq('id', a.id)
  })

  it('outro usuário não insere linha em nome de A', async () => {
    const r = await b.cli.from('despesas').insert({ user_id: a.id, data_despesa: '2026-05-10', competencia: '2026-05', categoria: 'consultas', valor_pago: 1 })
    expect(r.error).not.toBeNull()
  })

  it('não dá para usar dependente de outro usuário como beneficiário', async () => {
    const r = await b.cli.from('despesas').insert({ data_despesa: '2026-05-10', competencia: '2026-05', categoria: 'consultas', valor_pago: 1, beneficiario_id: depA })
    expect(r.error).not.toBeNull()
  })

  it('anexos: outro usuário não lista, não baixa e não grava na pasta de A', async () => {
    expect((await b.cli.storage.from('anexos').list(`${a.id}/${despesaA}`)).data ?? []).toHaveLength(0)
    expect((await b.cli.storage.from('anexos').download(`${a.id}/${despesaA}/nota.png`)).error).not.toBeNull()
    expect((await b.cli.storage.from('anexos').upload(`${a.id}/${despesaA}/invasor.png`, new Blob(['x'], { type: 'image/png' }), { contentType: 'image/png' })).error).not.toBeNull()
    expect((await a.cli.storage.from('anexos').download(`${a.id}/${despesaA}/nota.png`)).error).toBeNull()
  })

  it('anexos: o bucket recusa tipos fora da lista (migração 20261203000100)', async () => {
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' })
    expect((await a.cli.storage.from('anexos').upload(`${a.id}/${despesaA}/x.svg`, svg, { contentType: 'image/svg+xml' })).error).not.toBeNull()
    const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    expect((await a.cli.storage.from('anexos').upload(`${a.id}/${despesaA}/nota.pdf`, pdf, { contentType: 'application/pdf' })).error).toBeNull()
    await a.cli.storage.from('anexos').remove([`${a.id}/${despesaA}/nota.pdf`])
  })

  it('usuário anônimo (sem login) não lê nada', async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } })
    const r = await anon.from('despesas').select('*')
    expect((r.data ?? []).length).toBe(0)
  })

  it('excluir_minha_conta apaga o usuário e os dados em cascata', async () => {
    const c = await criarUsuario('c')
    await c.cli.from('despesas').insert({ data_despesa: '2026-05-10', competencia: '2026-05', categoria: 'consultas', valor_pago: 10 })
    expect((await c.cli.rpc('excluir_minha_conta')).error).toBeNull()
    expect((await admin.from('despesas').select('id').eq('user_id', c.id)).data).toHaveLength(0)
    expect((await admin.auth.admin.getUserById(c.id)).data.user).toBeNull()
  })
})

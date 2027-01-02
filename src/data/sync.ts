import { comPrazo } from '@/lib/prazo'
import { supabase } from '@/lib/supabase'
import { banco, TABELAS_SYNC, usuarioDoBanco, type TabelaSync } from './db'

/**
 * Sincronização entre o cache local (Dexie) e o Supabase.
 * - push: envia as linhas com _dirty ≠ 0 (upsert). Anexos sobem o arquivo antes dos metadados.
 * - pull: busca o que mudou no servidor desde a última sincronização (updated_at é do servidor).
 * Conflito: alteração local pendente prevalece até ser enviada. Nenhum dado de saúde é logado.
 */

type Estado = 'ocioso' | 'sincronizando' | 'offline' | 'erro'
let estado: Estado = 'ocioso'
let pendente = false
let inicioSync = 0
const PRAZO_SYNC = 90_000

let ultimaSincronizacao: Date | null = null
export const ultimaSync = () => ultimaSincronizacao
let timer: ReturnType<typeof setTimeout> | null = null
const ouvintes = new Set<(e: Estado) => void>()

export const estadoSync = () => estado
export function ouvirSync(f: (e: Estado) => void) {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}
function mudar(e: Estado) {
  estado = e
  ouvintes.forEach((f) => f(e))
}

/** Agenda uma sincronização (debounce), chamada após cada alteração local. */
export function agendarSync(ms = 800) {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void sincronizar(), ms)
}

const CAMPOS_LOCAIS = ['_dirty', '_upload', 'blob', 'dados', '_padrao']

/** Segredos que NUNCA vão ao servidor nem vêm dele (ex.: chave da API da Anthropic, dado antigo). */
function semSegredos(tabela: string, linha: Record<string, unknown>): Record<string, unknown> {
  if (tabela !== 'configuracoes' || !linha.preferencias || typeof linha.preferencias !== 'object') return linha
  const { chaveIa: _remover, ...preferencias } = linha.preferencias as Record<string, unknown>
  void _remover
  return { ...linha, preferencias }
}

/** Linha como vai para o servidor: sem campos locais, sem updated_at (o servidor define) e sem segredos. */
export function paraServidor(tabela: string, linha: Record<string, unknown>): Record<string, unknown> {
  const r: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(linha)) if (!CAMPOS_LOCAIS.includes(k) && k !== 'updated_at') r[k] = v
  return semSegredos(tabela, r)
}

const NUMERICOS = ['valor', 'valor_pago', 'valor_solicitado', 'valor_reembolsado', 'valor_glosado', 'valor_original', 'taxa_cambio']
function doServidor(linha: Record<string, unknown>, tabela = '') {
  for (const k of NUMERICOS) if (linha[k] != null) linha[k] = Number(linha[k])
  return semSegredos(tabela, linha)
}

export async function sincronizar(): Promise<void> {
  // uma sincronização presa (rede que não responde) é liberada depois do prazo
  if (estado === 'sincronizando' && Date.now() - inicioSync < PRAZO_SYNC) {
    pendente = true
    return
  }
  if (!navigator.onLine) {
    mudar('offline')
    return
  }
  mudar('sincronizando')
  inicioSync = Date.now()
  let falhou = false
  // 1º baixa da nuvem (assim um aparelho novo recebe tudo antes de enviar algo);
  // 2º envia o que mudou aqui. Falha numa tabela não impede as outras.
  for (const etapa of [receber, enviar, sincronizarPerfil]) {
    try {
      await etapa()
    } catch {
      falhou = true
    }
  }
  ultimaSincronizacao = falhou ? ultimaSincronizacao : new Date()
  mudar(falhou ? (navigator.onLine ? 'erro' : 'offline') : 'ocioso')
  if (pendente) {
    pendente = false
    agendarSync(200)
  }
}

/**
 * Padrões criados por este aparelho (titular, configurações, limite inicial) são descartados quando
 * a nuvem traz o registro equivalente criado por outro aparelho. Assim vários aparelhos não duplicam.
 */
async function descartarPadraoEquivalente(tabela: import('dexie').Table, t: TabelaSync, srv: Record<string, unknown>) {
  if ((UNICAS_POR_USUARIO as readonly string[]).includes(t)) {
    const locais = await tabela.filter((l) => l._padrao === 1 && l.id !== srv.id).toArray()
    for (const l of locais) await tabela.delete(l.id)
  } else if (t === 'titulares') {
    // só o padrão que nunca foi enviado (ainda pendente); o já enviado é um titular de verdade
    const locais = await tabela.filter((l) => l._padrao === 1 && Boolean(l._dirty) && l.id !== srv.id).toArray()
    for (const l of locais) await descartarTitularPadrao(l.id)
  } else if (t === 'limites' && !srv.titular_id && !srv.so_mes) {
    const locais = await tabela.filter((l) => l._padrao === 1 && l.id !== srv.id && l.inicio_vigencia === srv.inicio_vigencia && Number(l.valor) === Number(srv.valor)).toArray()
    for (const l of locais) await tabela.delete(l.id)
  }
}

/** Tabelas com um único registro por usuário (restrição unique em user_id no banco). */
const UNICAS_POR_USUARIO = ['configuracoes'] as const

/**
 * Um titular "padrão" criado por este aparelho antes de conhecer a nuvem é descartado quando a nuvem
 * já tem titular. Os registros que apontavam para ele passam ao titular principal (titular_id null). D-035
 */
async function descartarTitularPadrao(id: string) {
  const db = banco()
  for (const t of ['despesas', 'recebimentos', 'limites_adicionais', 'limites'] as const) {
    const tabela = db.table(t)
    const ligados = await tabela.filter((r) => r.titular_id === id).toArray()
    for (const r of ligados) await tabela.put({ ...r, titular_id: null, _dirty: r._dirty || Date.now() })
  }
  await db.titulares.delete(id)
}

async function enviar() {
  const db = banco()
  const uid = usuarioDoBanco()
  let falhou = false
  for (const t of TABELAS_SYNC) {
    try {
      await enviarTabela(t, uid)
    } catch {
      falhou = true
    }
  }
  if (falhou) throw new Error('push')
  void db
}

async function enviarTabela(t: TabelaSync, uid: string) {
  const db = banco()
  {
    const tabela = db.table(t)
    let sujas = await tabela.where('_dirty').above(0).toArray()
    if (sujas.length === 0) return

    // Limite padrão criado offline em mais de um aparelho: não envia se a nuvem já tem limite igual.
    if (t === 'limites') {
      const padroes = sujas.filter((l) => String(l.fonte ?? '').startsWith('Padrão do app'))
      if (padroes.length) {
        const { data: existentes } = await comPrazo(supabase.from('limites').select('id, valor, inicio_vigencia').eq('user_id', uid).eq('deleted', false).is('titular_id', null).not('so_mes', 'is', true))
        for (const l of padroes) {
          const igual = (existentes ?? []).find((e) => e.id !== l.id && e.inicio_vigencia === l.inicio_vigencia && Number(e.valor) === Number(l.valor))
          if (igual) {
            await tabela.delete(l.id)
            sujas = sujas.filter((x) => x.id !== l.id)
          }
        }
        if (sujas.length === 0) return
      }
    }

    // Titular padrão criado offline num aparelho novo: se a nuvem já tem titular, não envia o padrão.
    if (t === 'titulares') {
      const padroes = sujas.filter((l) => l._padrao === 1)
      if (padroes.length) {
        const { data: existentes, error } = await comPrazo(supabase.from('titulares').select('id').eq('user_id', uid).eq('deleted', false).limit(1))
        if (error) throw new Error('push titulares')
        if (existentes?.length) {
          for (const l of padroes) await descartarTitularPadrao(l.id)
          sujas = sujas.filter((x) => x._padrao !== 1)
          if (sujas.length === 0) return
        }
      }
    }

    // Aparelho novo pode ter criado o padrão antes de baixar o da nuvem: adota o da nuvem.
    if ((UNICAS_POR_USUARIO as readonly string[]).includes(t)) {
      const { data: noServidor } = await comPrazo(supabase.from(t).select('*').eq('user_id', uid).maybeSingle())
      if (noServidor) {
        for (const l of sujas.filter((x) => x.id !== noServidor.id)) await tabela.delete(l.id)
        const local = await tabela.get(noServidor.id)
        if (!local) await tabela.put({ ...doServidor(noServidor, t), _dirty: 0 })
        sujas = sujas.filter((x) => x.id === noServidor.id)
        if (sujas.length === 0) return
      }
    }

    if (t === 'anexos') {
      for (const a of sujas) {
        const arquivo = a.dados ? new Blob([a.dados], { type: a.mime ?? 'application/octet-stream' }) : a.blob
        if (a._upload && arquivo && !a.deleted) {
          const { error } = await comPrazo(supabase.storage.from('anexos').upload(a.storage_path, arquivo, { upsert: true, contentType: a.mime ?? undefined }), 120_000)
          if (error) throw new Error('upload')
        }
        if (a.deleted) await comPrazo(supabase.storage.from('anexos').remove([a.storage_path]))
      }
    }

    const { data, error } = await comPrazo(
      supabase
        .from(t)
        .upsert(sujas.map((l) => paraServidor(t, { ...l, user_id: uid })))
        .select(),
    )
    if (error) throw new Error(`push ${t}`)
    await db.transaction('rw', tabela, async () => {
      for (const srv of data ?? []) {
        const local = await tabela.get(srv.id)
        const enviada = sujas.find((s) => s.id === srv.id)
        // só limpa se não houve nova alteração local durante o envio
        if (local && enviada && local._dirty === enviada._dirty) {
          await tabela.put({ ...semSegredos(t, local), ...doServidor(srv, t), _dirty: 0, _upload: 0, _padrao: 0 })
        }
      }
    })
  }
}

async function receber() {
  const db = banco()
  let falhou = false
  for (const t of TABELAS_SYNC) {
    try {
      await receberTabela(t)
    } catch {
      falhou = true
    }
  }
  if (falhou) throw new Error('pull')
  void db
}

async function receberTabela(t: TabelaSync) {
  const db = banco()
  {
    const chave = `pull:${t}`
    const cursor = (await db.meta.get(chave))?.valor ?? '1970-01-01T00:00:00Z'
    // margem de 5 min: pega também gravações de outro aparelho que terminaram depois da última busca
    // (o updated_at é o início da transação no servidor). Rebaixar linhas é inofensivo.
    const desde = new Date(Math.max(0, Date.parse(cursor) - 5 * 60_000)).toISOString()
    let maior = cursor
    let pagina = 0
    for (;;) {
      const { data, error } = await comPrazo(
        supabase
          .from(t)
          .select('*')
          .gt('updated_at', desde)
          .order('updated_at', { ascending: true })
          .range(pagina * 1000, pagina * 1000 + 999),
      )
      if (error) throw new Error(`pull ${t}`)
      const tabela = db.table(t as TabelaSync)
      await db.transaction('rw', tabela, async () => {
        for (const srv of data ?? []) {
          if (!srv.deleted) await descartarPadraoEquivalente(tabela, t, srv)
          const local = await tabela.get(srv.id)
          if (local?._dirty) continue
          await tabela.put({ ...(local ? semSegredos(t, local) : {}), ...doServidor(srv, t), _dirty: 0 })
          if (srv.updated_at > maior) maior = srv.updated_at
        }
      })
      if (!data || data.length < 1000) break
      pagina++
    }
    await db.meta.put({ chave, valor: maior })
  }
}

async function sincronizarPerfil() {
  const db = banco()
  const { data } = await comPrazo(supabase.from('perfis').select('*').maybeSingle())
  if (data) await db.perfil.put(data)
}

/** Baixa o arquivo de um anexo (do cache local ou do Storage). */
export async function obterArquivo(anexoId: string): Promise<Blob | null> {
  const db = banco()
  const a = await db.anexos.get(anexoId)
  if (!a) return null
  if (a.dados) return new Blob([a.dados], { type: a.mime ?? 'application/octet-stream' })
  if (a.blob) return a.blob
  const { data, error } = await comPrazo(supabase.storage.from('anexos').download(a.storage_path), 60_000).catch(() => ({ data: null, error: new Error('prazo') }))
  if (error || !data) return null
  await db.anexos.update(anexoId, { dados: await data.arrayBuffer() }).catch(() => undefined)
  return data
}

let pararAtual: (() => void) | null = null
export function pararSyncAutomatico() {
  pararAtual?.()
  pararAtual = null
}

export function iniciarSyncAutomatico(): () => void {
  pararSyncAutomatico()
  const online = () => agendarSync(100)
  window.addEventListener('online', online)
  window.addEventListener('offline', () => mudar('offline'))
  const intervalo = setInterval(() => agendarSync(0), 60_000)
  // ao voltar para o app (trocar de aba, desbloquear o celular), busca o que mudou em outro aparelho
  const aoVoltar = () => {
    if (document.visibilityState === 'visible') agendarSync(100)
  }
  document.addEventListener('visibilitychange', aoVoltar)
  window.addEventListener('focus', aoVoltar)
  agendarSync(0)
  pararAtual = () => {
    window.removeEventListener('online', online)
    document.removeEventListener('visibilitychange', aoVoltar)
    window.removeEventListener('focus', aoVoltar)
    clearInterval(intervalo)
    if (timer) clearTimeout(timer)
  }
  return pararSyncAutomatico
}

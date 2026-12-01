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

const CAMPOS_LOCAIS = ['_dirty', '_upload', 'blob']
function paraServidor(linha: Record<string, unknown>) {
  const r: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(linha)) if (!CAMPOS_LOCAIS.includes(k) && k !== 'updated_at') r[k] = v
  return r
}

const NUMERICOS = ['valor', 'valor_pago', 'valor_solicitado', 'valor_reembolsado', 'valor_glosado', 'valor_original', 'taxa_cambio']
function doServidor(linha: Record<string, unknown>) {
  for (const k of NUMERICOS) if (linha[k] != null) linha[k] = Number(linha[k])
  return linha
}

export async function sincronizar(): Promise<void> {
  if (estado === 'sincronizando') {
    pendente = true
    return
  }
  if (!navigator.onLine) {
    mudar('offline')
    return
  }
  mudar('sincronizando')
  try {
    await enviar()
    await receber()
    await sincronizarPerfil()
    mudar('ocioso')
  } catch {
    mudar(navigator.onLine ? 'erro' : 'offline')
  }
  if (pendente) {
    pendente = false
    agendarSync(200)
  }
}

async function enviar() {
  const db = banco()
  const uid = usuarioDoBanco()
  for (const t of TABELAS_SYNC) {
    const tabela = db.table(t)
    const sujas = await tabela.where('_dirty').above(0).toArray()
    if (sujas.length === 0) continue

    if (t === 'anexos') {
      for (const a of sujas) {
        if (a._upload && a.blob && !a.deleted) {
          const { error } = await supabase.storage.from('anexos').upload(a.storage_path, a.blob, { upsert: true, contentType: a.mime ?? undefined })
          if (error) throw new Error('upload')
        }
        if (a.deleted) await supabase.storage.from('anexos').remove([a.storage_path])
      }
    }

    const { data, error } = await supabase
      .from(t)
      .upsert(sujas.map((l) => paraServidor({ ...l, user_id: uid })))
      .select()
    if (error) throw new Error(`push ${t}`)
    await db.transaction('rw', tabela, async () => {
      for (const srv of data ?? []) {
        const local = await tabela.get(srv.id)
        const enviada = sujas.find((s) => s.id === srv.id)
        // só limpa se não houve nova alteração local durante o envio
        if (local && enviada && local._dirty === enviada._dirty) {
          await tabela.put({ ...local, ...doServidor(srv), _dirty: 0, _upload: 0 })
        }
      }
    })
  }
}

async function receber() {
  const db = banco()
  for (const t of TABELAS_SYNC) {
    const chave = `pull:${t}`
    const desde = (await db.meta.get(chave))?.valor ?? '1970-01-01T00:00:00Z'
    let maior = desde
    let pagina = 0
    for (;;) {
      const { data, error } = await supabase
        .from(t)
        .select('*')
        .gt('updated_at', desde)
        .order('updated_at', { ascending: true })
        .range(pagina * 1000, pagina * 1000 + 999)
      if (error) throw new Error(`pull ${t}`)
      const tabela = db.table(t as TabelaSync)
      await db.transaction('rw', tabela, async () => {
        for (const srv of data ?? []) {
          const local = await tabela.get(srv.id)
          if (local?._dirty) continue
          await tabela.put({ ...(local ?? {}), ...doServidor(srv), _dirty: 0 })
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
  const { data } = await supabase.from('perfis').select('*').maybeSingle()
  if (data) await db.perfil.put(data)
}

/** Baixa o arquivo de um anexo (do cache local ou do Storage). */
export async function obterArquivo(anexoId: string): Promise<Blob | null> {
  const db = banco()
  const a = await db.anexos.get(anexoId)
  if (!a) return null
  if (a.blob) return a.blob
  const { data, error } = await supabase.storage.from('anexos').download(a.storage_path)
  if (error || !data) return null
  await db.anexos.update(anexoId, { blob: data })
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
  agendarSync(0)
  pararAtual = () => {
    window.removeEventListener('online', online)
    clearInterval(intervalo)
    if (timer) clearTimeout(timer)
  }
  return pararSyncAutomatico
}

import { useLiveQuery } from 'dexie-react-hooks'
import { DATA_INICIAL_PADRAO, LIMITE_PADRAO } from '@/domain/limites'
import { ordenarTitulares } from '@/domain/titulares'
import type { Configuracoes, Dependente, Despesa, Limite, LimiteAdicional, ModeloMapeamento, Perfil, Recebimento, Titular } from '@/domain/tipos'
import { banco, usuarioDoBanco, type AnexoLocal, type TabelaSync } from './db'
import { agendarSync } from './sync'

const marca = () => Date.now()

/** Grava (insere ou altera) uma linha localmente e agenda a sincronização. */
export async function salvar<T extends { id: string }>(tabela: TabelaSync, linha: T): Promise<T> {
  const registro = { ...linha, user_id: usuarioDoBanco(), deleted: (linha as { deleted?: boolean }).deleted ?? false, _dirty: marca() }
  await banco().table(tabela).put(registro)
  agendarSync()
  return registro
}

export async function salvarVarios<T extends { id: string }>(tabela: TabelaSync, linhas: T[]): Promise<void> {
  const uid = usuarioDoBanco()
  const m = marca()
  await banco().table(tabela).bulkPut(linhas.map((l) => ({ ...l, user_id: uid, deleted: false, _dirty: m })))
  agendarSync()
}

/** Exclusão lógica (sincronizada). Retorna a linha anterior para o "desfazer". */
export async function excluir(tabela: TabelaSync, id: string) {
  const t = banco().table(tabela)
  const antes = await t.get(id)
  if (!antes) return null
  await t.put({ ...antes, deleted: true, _dirty: marca() })
  if (tabela === 'despesas') {
    const anexos = await banco().anexos.where('despesa_id').equals(id).toArray()
    for (const a of anexos) await banco().anexos.put({ ...a, deleted: true, _dirty: marca() })
  }
  agendarSync()
  return antes
}

export async function restaurar(tabela: TabelaSync, id: string) {
  const t = banco().table(tabela)
  const l = await t.get(id)
  if (!l) return
  await t.put({ ...l, deleted: false, _dirty: marca() })
  if (tabela === 'despesas') {
    const anexos = await banco().anexos.where('despesa_id').equals(id).toArray()
    for (const a of anexos) await banco().anexos.put({ ...a, deleted: false, _dirty: marca() })
  }
  agendarSync()
}

export class TipoNaoAceito extends Error {
  nome: string
  constructor(nome: string) {
    super(`Tipo de arquivo não aceito: ${nome}`)
    this.nome = nome
  }
}

export async function anexarArquivo(despesaId: string, arquivo: Blob, nome: string): Promise<AnexoLocal> {
  const { tipoDoAnexo } = await import('@/domain/anexos')
  const mime = tipoDoAnexo(nome, arquivo.type)
  if (!mime) throw new TipoNaoAceito(nome)
  const uid = usuarioDoBanco()
  const id = crypto.randomUUID()
  const seguro = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80)
  const dados = await arquivo.arrayBuffer()
  const a: AnexoLocal = { id, user_id: uid, despesa_id: despesaId, storage_path: `${uid}/${despesaId}/${id}-${seguro}`, nome, mime, tamanho: arquivo.size, deleted: false, dados, _upload: 1, _dirty: marca() }
  await banco().anexos.put(a)
  agendarSync()
  return a
}

// ---------------------------------------------------------------------------
// Consultas reativas
// ---------------------------------------------------------------------------
const ativos = <T extends { deleted?: boolean }>(xs: T[]) => xs.filter((x) => !x.deleted)

export const useDespesas = (): Despesa[] | undefined => useLiveQuery(async () => ativos(await banco().despesas.toArray()), [])
export const useDespesa = (id?: string) => useLiveQuery(async () => (id ? banco().despesas.get(id) : undefined), [id])
export const useDependentes = (): Dependente[] => useLiveQuery(async () => ativos(await banco().dependentes.toArray()).sort((a, b) => a.nome.localeCompare(b.nome)), []) ?? []
/** Titulares do auxílio nesta conta, o principal primeiro (D-035). undefined enquanto carrega. */
export const useTitulares = (): Titular[] | undefined => useLiveQuery(async () => ordenarTitulares(await banco().titulares.toArray()), [])
/** Titular principal (o de ordem 0). */
export const useTitular = (): Titular | null | undefined => useLiveQuery(async () => ordenarTitulares(await banco().titulares.toArray())[0] ?? null, [])
export const useLimites = (): Limite[] => useLiveQuery(async () => ativos(await banco().limites.toArray()).sort((a, b) => a.inicio_vigencia.localeCompare(b.inicio_vigencia)), []) ?? []
export const useAdicionais = (): LimiteAdicional[] => useLiveQuery(async () => ativos(await banco().limites_adicionais.toArray()), []) ?? []
export const useConfig = (): Configuracoes | null | undefined => useLiveQuery(async () => ativos(await banco().configuracoes.toArray())[0] ?? null, [])
export const useRecebimentos = (): Recebimento[] => useLiveQuery(async () => ativos(await banco().recebimentos.toArray()).sort((a, b) => b.data_recebimento.localeCompare(a.data_recebimento)), []) ?? []
export const useModelos = (): ModeloMapeamento[] => useLiveQuery(async () => ativos(await banco().modelos_mapeamento.toArray()), []) ?? []
export const usePerfil = (): Perfil | undefined => useLiveQuery(async () => (await banco().perfil.toArray())[0], [])
export const useAnexos = (despesaId?: string) => useLiveQuery(async () => (despesaId ? ativos(await banco().anexos.where('despesa_id').equals(despesaId).toArray()) : []), [despesaId]) ?? []
export const usePendentes = () => useLiveQuery(async () => {
  let n = 0
  for (const t of ['despesas', 'dependentes', 'anexos', 'limites', 'recebimentos'] as const) n += await banco().table(t).where('_dirty').above(0).count()
  return n
}, []) ?? 0

/**
 * Garante os padrões do usuário: titular, configurações e o primeiro limite. O limite e a data
 * inicial vêm da fonte secundária e ficam editáveis (D-004).
 */
export async function garantirPadroes(): Promise<void> {
  const db = banco()
  const uid = usuarioDoBanco()
  if ((await db.configuracoes.count()) === 0) {
    await salvar('configuracoes', { _padrao: 1, id: crypto.randomUUID(), user_id: uid, data_inicial: DATA_INICIAL_PADRAO, ano_base_ir: new Date().getFullYear(), irpf: {}, preferencias: {} } satisfies Configuracoes & { _padrao?: number })
  }
  if ((await db.limites.count()) === 0) {
    await salvar('limites', { _padrao: 1, id: crypto.randomUUID(), user_id: uid, valor: LIMITE_PADRAO, inicio_vigencia: DATA_INICIAL_PADRAO, fonte: 'Padrão do app — resumo jornalístico (fonte secundária); conferir o ato do DG' } satisfies Limite & { _padrao?: number })
  }
  if ((await db.titulares.count()) === 0) {
    await salvar('titulares', { _padrao: 1, id: crypto.randomUUID(), user_id: uid, nome: null, ordem: 0, matricula: null, cpf: null, situacao: 'ativo', renuncia_per_capita: false, cnpjs_vinculados: [] } satisfies Titular & { _padrao?: number })
  }
}

/**
 * Converte a escolha "De quem é?" no id do beneficiário. Se for um parentesco ainda não cadastrado,
 * cria o dependente (uma única vez: se já existir um com esse parentesco, reaproveita).
 */
export async function resolverBeneficiario(valor: import('@/domain/parentesco').ValorBeneficiario): Promise<string | null> {
  if (valor === 'titular') return null
  if (valor.startsWith('dep:')) return valor.slice(4)
  const parentesco = valor.slice(5) as Exclude<import('@/domain/tipos').Parentesco, 'outro'>
  const existente = (await banco().dependentes.toArray()).find((d) => !d.deleted && d.parentesco === parentesco)
  if (existente) return existente.id
  const { dependenteDoParentesco } = await import('@/domain/parentesco')
  const novo = await salvar('dependentes', dependenteDoParentesco(parentesco, usuarioDoBanco()))
  return novo.id
}

/** Cadastra mais um titular do auxílio nesta conta (ex.: o cônjuge que também é servidor). D-035 */
export async function adicionarTitular(nome: string): Promise<Titular> {
  const ts = ordenarTitulares(await banco().titulares.toArray())
  const ordem = ts.reduce((m, t) => Math.max(m, t.ordem ?? 0), 0) + 1
  return salvar('titulares', { id: crypto.randomUUID(), user_id: usuarioDoBanco(), nome: nome.trim() || null, ordem, matricula: null, cpf: null, situacao: 'ativo', renuncia_per_capita: false, cnpjs_vinculados: [], _padrao: 0 } satisfies Titular & { _padrao?: number })
}

/** Quantos registros (despesas e recebimentos) são deste titular — para não excluir quem tem lançamentos. */
export async function registrosDoTitular(id: string): Promise<number> {
  const ts = await banco().titulares.toArray()
  const { titularDoRegistro } = await import('@/domain/titulares')
  let n = 0
  for (const t of ['despesas', 'recebimentos'] as const) n += (await banco().table(t).toArray()).filter((r) => !r.deleted && titularDoRegistro(r, ts) === id).length
  return n
}

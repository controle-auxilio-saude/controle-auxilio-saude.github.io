/**
 * Vários titulares do auxílio na mesma conta (ex.: o casal) e a visão "Família" (D-035).
 * - Cada titular tem as próprias despesas, recebimentos e verba extra, e o próprio teto mensal
 *   (o histórico geral vale para todos; o usuário pode alterar o de um titular, D-037).
 * - "Família" só soma: os lançamentos são sempre de um titular.
 * - Registro sem titular_id (ou com um titular que não existe mais) é do titular principal.
 */
import { reais, centavos, somar } from './dinheiro'
import { limiteVigente, resumoAno, type OpcoesResumo, type ResumoAno, type ResumoMes, type SituacaoMes } from './limites'
import type { Despesa, Limite, LimiteAdicional, Titular } from './tipos'

export const FAMILIA = 'familia' as const
/** Id de um titular ou FAMILIA. */
export type Selecao = string

type ComTitular = { titular_id?: string | null }

export function ordenarTitulares(ts: Titular[]): Titular[] {
  return ts.filter((t) => !t.deleted).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.id.localeCompare(b.id))
}

export function principal(ts: Titular[]): Titular | null {
  return ordenarTitulares(ts)[0] ?? null
}

/** Id do titular dono do registro (null só quando ainda não há titular nenhum). */
export function titularDoRegistro(r: ComTitular, ts: Titular[]): string | null {
  const ativos = ordenarTitulares(ts)
  if (r.titular_id && ativos.some((t) => t.id === r.titular_id)) return r.titular_id
  return ativos[0]?.id ?? null
}

export function doTitular<T extends ComTitular>(rows: T[], titularId: string | null, ts: Titular[]): T[] {
  if (ordenarTitulares(ts).length <= 1 || !titularId) return rows
  return rows.filter((r) => titularDoRegistro(r, ts) === titularId)
}

export function daSelecao<T extends ComTitular>(rows: T[], sel: Selecao | null | undefined, ts: Titular[]): T[] {
  if (!sel || sel === FAMILIA) return rows
  return doTitular(rows, sel, ts)
}

const primeiroNome = (n?: string | null) => (n ?? '').trim().split(/\s+/)[0] ?? ''

/** Nome exibido do titular: o informado; no principal sem nome, o primeiro nome do perfil. */
export function nomeTitular(t: Titular | null | undefined, ts: Titular[], nomePerfil?: string | null): string {
  if (!t) return 'Titular'
  if (t.nome?.trim()) return t.nome.trim()
  const ativos = ordenarTitulares(ts)
  const pos = ativos.findIndex((x) => x.id === t.id)
  if (pos <= 0) return primeiroNome(nomePerfil) || 'Titular'
  return `Titular ${pos + 1}`
}

/** Seleção válida para a lista atual: Família só com 2+ titulares; id inexistente volta ao padrão. */
export function selecaoValida(sel: Selecao | null | undefined, ts: Titular[]): Selecao {
  const ativos = ordenarTitulares(ts)
  const padrao = ativos.length > 1 ? FAMILIA : (ativos[0]?.id ?? FAMILIA)
  if (sel === FAMILIA) return padrao
  if (sel && ativos.some((t) => t.id === sel)) return sel
  return padrao
}

function situacaoConjunta(ms: ResumoMes[]): SituacaoMes {
  const comNotas = ms.filter((m) => m.quantidade > 0)
  if (comNotas.length === 0 || comNotas.some((m) => m.situacao === 'aberto')) return 'aberto'
  if (comNotas.every((m) => m.situacao === 'pago')) return 'pago'
  return 'solicitado'
}

const CAMPOS_MES = ['totalGasto', 'limite', 'reembolsavel', 'excedente', 'saldoAnterior', 'adicionalUsado', 'solicitado', 'reembolsado', 'glosado'] as const
const CAMPOS_ANO = ['totalGasto', 'reembolsavel', 'excedente', 'adicional', 'adicionalUsado', 'solicitado', 'reembolsado', 'glosado'] as const

/** Soma resumos de vários titulares (cada um já calculado com o próprio teto). */
export function somarResumos(rs: ResumoAno[]): ResumoAno {
  const [base] = rs
  const meses = base.meses.map((m0, i) => {
    const doMes = rs.map((r) => r.meses[i])
    const m: ResumoMes = { ...m0, quantidade: doMes.reduce((s, x) => s + x.quantidade, 0), situacao: situacaoConjunta(doMes) }
    for (const k of CAMPOS_MES) m[k] = somar(doMes.map((x) => x[k]))
    return m
  })
  const ano: ResumoAno = { ...base, meses, acumulaNoAno: rs.some((r) => r.acumulaNoAno) }
  for (const k of CAMPOS_ANO) ano[k] = reais(rs.reduce((s, r) => s + centavos(r[k]), 0))
  return ano
}

/** Limites que valem para um titular: os gerais e os dele. D-037 */
export function limitesDoTitular(limites: Limite[], titularId: string | null): Limite[] {
  return limites.filter((l) => !l.titular_id || l.titular_id === titularId)
}

export function limiteDoTitular(limites: Limite[], ano: number, mes: number, titularId: string | null, ts: Titular[]): number {
  return limiteVigente(limitesDoTitular(limites, titularId ?? principal(ts)?.id ?? null), ano, mes)
}

/** Limite do mês para a seleção: o do titular, ou a soma na Família. */
export function limiteDaSelecao(limites: Limite[], ano: number, mes: number, ts: Titular[], sel: Selecao | null | undefined): number {
  const ativos = ordenarTitulares(ts)
  if (ativos.length > 1 && (!sel || sel === FAMILIA)) return somar(ativos.map((t) => limiteDoTitular(limites, ano, mes, t.id, ts)))
  return limiteDoTitular(limites, ano, mes, ativos.length > 1 ? selecaoValida(sel, ts) : null, ts)
}

/** Resumo do ano para a seleção: um titular, ou a Família (soma dos titulares). */
export function resumoDaSelecao(
  despesas: Despesa[],
  limites: Limite[],
  adicionais: LimiteAdicional[],
  ano: number,
  opcoes: OpcoesResumo,
  ts: Titular[],
  sel: Selecao | null | undefined,
): ResumoAno {
  const ativos = ordenarTitulares(ts)
  const doUm = (id: string | null) =>
    resumoAno(doTitular(despesas, id, ts), limitesDoTitular(limites, id), doTitular(adicionais, id, ts), ano, {
      ...opcoes,
      recebimentos: opcoes.recebimentos && doTitular(opcoes.recebimentos, id, ts),
    })
  if (ativos.length <= 1) return resumoAno(despesas, limitesDoTitular(limites, ativos[0]?.id ?? null), adicionais, ano, opcoes)
  if (!sel || sel === FAMILIA) return somarResumos(ativos.map((t) => doUm(t.id)))
  return doUm(selecaoValida(sel, ts))
}

/** Verba extra de um titular num ano (registro sem titular é do principal). */
export function verbaDoTitular(adicionais: LimiteAdicional[], ano: number, titularId: string | null, ts: Titular[]): LimiteAdicional | undefined {
  return adicionais.find((a) => !a.deleted && a.ano === ano && (ordenarTitulares(ts).length <= 1 || titularDoRegistro(a, ts) === titularId))
}

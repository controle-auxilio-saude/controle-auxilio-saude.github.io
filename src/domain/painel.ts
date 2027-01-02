import { CATEGORIAS, getCategoria, type CategoriaId } from './categorias'
import { anoDe, competencia, mesDe, MESES_CURTOS } from './datas'
import { percentual, somar } from './dinheiro'
import { limiteVigente, solicitadoDe } from './limites'
import { recebidoNoPeriodo } from './recebimentos'
import { STATUS } from './status'
import type { Dependente, Despesa, Limite, Recebimento, StatusDespesa } from './tipos'
import { chavePrestador } from './validacoes'

export interface Filtros {
  ano?: number
  mes?: number
  beneficiario?: string // 'titular' | id do dependente
  categoria?: CategoriaId
  status?: StatusDespesa | 'glosado'
  exterior?: boolean
  prestador?: string
}

export function filtrar(despesas: Despesa[], f: Filtros): Despesa[] {
  return despesas.filter((d) => {
    if (d.deleted) return false
    if (f.ano && anoDe(d.competencia) !== f.ano) return false
    if (f.mes && mesDe(d.competencia) !== f.mes) return false
    if (f.beneficiario) {
      if (f.beneficiario === 'titular' ? d.beneficiario_id != null : d.beneficiario_id !== f.beneficiario) return false
    }
    if (f.categoria && d.categoria !== f.categoria) return false
    if (f.status === 'glosado' ? !d.glosa : f.status && d.status !== f.status) return false
    if (f.exterior && !d.exterior) return false
    if (f.prestador && chavePrestador(d) !== f.prestador) return false
    return true
  })
}

export interface Totais {
  gasto: number
  solicitado: number
  reembolsado: number
  glosado: number
  /** glosado ÷ solicitado, em % */
  taxaGlosa: number
}

/**
 * Totais das despesas. Solicitado: ver `solicitadoDe`. Reembolsado: o que veio dos Recebidos
 * (`reembolsadoRecebido`, quando houver) ou, senão, o informado em cada despesa. D-034.
 */
export function totais(ds: Despesa[], reembolsadoRecebido: number | null = null): Totais {
  const solicitado = somar(ds.map(solicitadoDe))
  const glosado = somar(ds.map((d) => d.valor_glosado))
  const reembolsado = reembolsadoRecebido ?? somar(ds.map((d) => d.valor_reembolsado))
  return { gasto: somar(ds.map((d) => d.valor_pago)), solicitado, reembolsado, glosado, taxaGlosa: percentual(glosado, solicitado) }
}

/** Os filtros que não dá para aplicar aos recebimentos (eles não são ligados a despesas). */
export const filtraPorDespesa = (f: Filtros) => Boolean(f.beneficiario || f.categoria || f.status || f.exterior || f.prestador)

/** Reembolsado do período segundo a tela Recebidos; null se houver filtro por despesa ou nenhum recebimento no período. */
export function reembolsadoDosRecebidos(recebimentos: Recebimento[], f: Filtros): number | null {
  if (filtraPorDespesa(f)) return null
  const r = recebidoNoPeriodo(recebimentos, f.ano, f.mes)
  return r.quantidade > 0 ? r.total : null
}

export interface Fatia {
  chave: string
  nome: string
  valor: number
  percentual: number
}

export function porCategoria(ds: Despesa[]): Fatia[] {
  const total = somar(ds.map((d) => d.valor_pago))
  return CATEGORIAS.map((c) => {
    const valor = somar(ds.filter((d) => d.categoria === c.id).map((d) => d.valor_pago))
    return { chave: c.id, nome: c.nome, valor, percentual: percentual(valor, total) }
  })
    .filter((f) => f.valor > 0)
    .sort((a, b) => b.valor - a.valor)
}

/** "Neste período, seu maior gasto foi com {categoria} ({x}% do total), seguido de {2ª} e {3ª}". */
export function textoDestaque(fatias: Fatia[]): string {
  if (fatias.length === 0) return 'Nenhuma despesa no período.'
  const [a, b, c] = fatias
  let t = `Neste período, seu maior gasto foi com ${a.nome} (${a.percentual.toLocaleString('pt-BR')}% do total)`
  if (b && c) t += `, seguido de ${b.nome} e ${c.nome}`
  else if (b) t += `, seguido de ${b.nome}`
  return `${t}.`
}

export type LinhaMensal = { mes: string; numero: number; total: number; solicitado: number; limite: number; acimaDoLimite: boolean } & Partial<Record<CategoriaId, number>>

/** Gasto mensal por categoria (barras empilhadas) + solicitado × limite (linha). */
export function porMes(ds: Despesa[], ano: number, limites: Limite[] | ((mes: number) => number)): LinhaMensal[] {
  return MESES_CURTOS.map((nome, i) => {
    const comp = competencia(ano, i + 1)
    const doMes = ds.filter((d) => d.competencia === comp)
    const linha: LinhaMensal = {
      mes: nome,
      numero: i + 1,
      total: somar(doMes.map((d) => d.valor_pago)),
      solicitado: somar(doMes.map(solicitadoDe)),
      limite: typeof limites === 'function' ? limites(i + 1) : limiteVigente(limites, ano, i + 1),
      acimaDoLimite: false,
    }
    linha.acimaDoLimite = linha.limite > 0 && linha.solicitado > linha.limite
    for (const c of CATEGORIAS) {
      const v = somar(doMes.filter((d) => d.categoria === c.id).map((d) => d.valor_pago))
      if (v) linha[c.id] = v
    }
    return linha
  })
}

export function porBeneficiario(ds: Despesa[], dependentes: Dependente[], nomeTitular: string): Fatia[] {
  const total = somar(ds.map((d) => d.valor_pago))
  const grupos: Array<{ chave: string; nome: string; filtro: (d: Despesa) => boolean }> = [
    { chave: 'titular', nome: nomeTitular || 'Titular', filtro: (d) => d.beneficiario_id == null },
    ...dependentes.filter((x) => !x.deleted).map((dep) => ({ chave: dep.id, nome: dep.nome, filtro: (d: Despesa) => d.beneficiario_id === dep.id })),
  ]
  return grupos
    .map((g) => {
      const valor = somar(ds.filter(g.filtro).map((d) => d.valor_pago))
      return { chave: g.chave, nome: g.nome, valor, percentual: percentual(valor, total) }
    })
    .filter((f) => f.valor > 0)
    .sort((a, b) => b.valor - a.valor)
}

/** Quantidade de despesas por situação; glosadas aparecem à parte. */
export function porStatus(ds: Despesa[]): Fatia[] {
  const total = ds.length
  const fatias: Fatia[] = (Object.keys(STATUS) as StatusDespesa[]).map((s) => {
    const n = ds.filter((d) => d.status === s && !d.glosa).length
    return { chave: s, nome: STATUS[s].rotulo, valor: n, percentual: percentual(n, total) }
  })
  const glosadas = ds.filter((d) => d.glosa).length
  fatias.push({ chave: 'glosado', nome: 'Com glosa', valor: glosadas, percentual: percentual(glosadas, total) })
  return fatias.filter((f) => f.valor > 0)
}

export function topPrestadores(ds: Despesa[], n = 10): Fatia[] {
  const total = somar(ds.map((d) => d.valor_pago))
  const mapa = new Map<string, { nome: string; valores: number[] }>()
  for (const d of ds) {
    const k = chavePrestador(d)
    if (!k) continue
    const atual = mapa.get(k) ?? { nome: d.prestador_nome || d.prestador_doc || k, valores: [] }
    atual.valores.push(d.valor_pago)
    mapa.set(k, atual)
  }
  return [...mapa.entries()]
    .map(([chave, v]) => {
      const valor = somar(v.valores)
      return { chave, nome: v.nome, valor, percentual: percentual(valor, total) }
    })
    .sort((a, b) => b.valor - a.valor)
    .slice(0, n)
}

export const nomeCategoria = (id: string): string => getCategoria(id as CategoriaId).nome

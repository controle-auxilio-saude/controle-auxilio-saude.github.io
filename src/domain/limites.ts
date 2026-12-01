import { competencia, mesDe, ultimoDiaDoMes } from './datas'
import { centavos, menor, reais, somar, subtrair } from './dinheiro'
import type { Despesa, Limite, LimiteAdicional } from './tipos'

/**
 * Padrões editáveis. A IN 334/2026 não fixa valor (art. 10, caput: "a ser fixado em ato do
 * Diretor-Geral"). O valor e a data abaixo aparecem SÓ no resumo jornalístico (fonte secundária).
 */
export const LIMITE_PADRAO = 1300
export const DATA_INICIAL_PADRAO = '2026-04-06'
export const AVISO_LIMITE_PADRAO =
  'A IN 334/2026 não traz o valor do limite mensal (art. 10). O valor de R$ 1.300,00 e a Portaria DG/PF 19.092/2026 aparecem só no resumo jornalístico (fonte secundária). Confira o ato vigente e ajuste se necessário.'
export const AVISO_DATA_INICIAL =
  'A data de 06/04/2026 como início das despesas elegíveis aparece só no resumo jornalístico (fonte secundária). Confira nas fontes oficiais.'
export const AVISO_EXCEDENTE = 'Não gera crédito nem saldo acumulado para os meses seguintes (IN 334/2026, art. 10, §§ 3º e 8º).'

/** Meses do último bimestre do exercício — IN 334/2026, art. 10, § 4º */
export const MESES_BIMESTRE_FINAL = [11, 12] as const

/**
 * Limite vigente no mês: o de maior data de início que já estava em vigor no último dia do mês.
 * IN 334/2026, art. 10, §§ 1º e 2º (Redação dada pela IN 345): o ato fixa valor e data de início, e o
 * limite vale até novo ato. Regra de mês com troca no meio: ver docs/DECISOES.md, D-014.
 */
export function limiteVigente(limites: Limite[], ano: number, mes: number): number {
  const fim = ultimoDiaDoMes(ano, mes)
  const vigentes = limites.filter((l) => !l.deleted && l.inicio_vigencia <= fim).sort((a, b) => b.inicio_vigencia.localeCompare(a.inicio_vigencia))
  return vigentes[0]?.valor ?? 0
}

export type SituacaoMes = 'aberto' | 'solicitado' | 'pago'

export interface ResumoMes {
  ano: number
  mes: number
  competencia: string
  quantidade: number
  totalGasto: number
  limite: number
  /** Menor valor entre o total gasto e o limite mensal — IN 334/2026, art. 10, § 3º */
  reembolsavel: number
  /** O que passou do limite. Não gera crédito nem saldo — IN 334/2026, art. 10, § 8º */
  excedente: number
  /** Parte do excedente coberta pelo limite adicional do bimestre (art. 10, §§ 4º a 7º). */
  adicionalUsado: number
  solicitado: number
  reembolsado: number
  glosado: number
  situacao: SituacaoMes
}

export interface ResumoAno {
  ano: number
  meses: ResumoMes[]
  totalGasto: number
  reembolsavel: number
  excedente: number
  adicional: number
  adicionalUsado: number
  solicitado: number
  reembolsado: number
  glosado: number
}

function situacaoDo(despesas: Despesa[]): SituacaoMes {
  if (despesas.length === 0 || despesas.some((d) => d.status === 'lancado')) return 'aberto'
  if (despesas.every((d) => d.status === 'liberado' || d.status === 'cancelado')) return 'pago'
  return 'solicitado'
}

/** Resumo de um mês, sem o limite adicional (que é calculado no ano). */
export function resumoMes(despesas: Despesa[], limites: Limite[], ano: number, mes: number): ResumoMes {
  const comp = competencia(ano, mes)
  const doMes = despesas.filter((d) => !d.deleted && d.competencia === comp)
  const totalGasto = somar(doMes.map((d) => d.valor_pago))
  const limite = limiteVigente(limites, ano, mes)
  const reembolsavel = menor(totalGasto, limite) // art. 10, § 3º
  return {
    ano,
    mes,
    competencia: comp,
    quantidade: doMes.length,
    totalGasto,
    limite,
    reembolsavel,
    excedente: subtrair(totalGasto, reembolsavel), // art. 10, § 8º: não acumula
    adicionalUsado: 0,
    solicitado: somar(doMes.map((d) => d.valor_solicitado)),
    reembolsado: somar(doMes.map((d) => d.valor_reembolsado)),
    glosado: somar(doMes.map((d) => d.valor_glosado)),
    situacao: situacaoDo(doMes),
  }
}

/**
 * Resumo anual. Cada mês é independente: o excedente de um mês nunca passa para o seguinte
 * (art. 10, § 8º). O limite adicional, se houver ato (art. 10, § 4º), cobre o excedente de
 * novembro e dezembro, nessa ordem, sem alterar o limite mensal (§ 7º). Ver D-015.
 */
export function resumoAno(despesas: Despesa[], limites: Limite[], adicionais: LimiteAdicional[], ano: number): ResumoAno {
  const meses = Array.from({ length: 12 }, (_, i) => resumoMes(despesas, limites, ano, i + 1))
  const adicional = somar(adicionais.filter((a) => !a.deleted && a.ano === ano).map((a) => a.valor))
  let saldoAdicional = centavos(adicional)
  for (const m of meses) {
    if (!(MESES_BIMESTRE_FINAL as readonly number[]).includes(mesDe(m.competencia))) continue
    const usado = Math.min(saldoAdicional, centavos(m.excedente))
    saldoAdicional -= usado
    m.adicionalUsado = reais(usado)
    m.reembolsavel = reais(centavos(m.reembolsavel) + usado)
    m.excedente = reais(centavos(m.excedente) - usado)
  }
  return {
    ano,
    meses,
    totalGasto: somar(meses.map((m) => m.totalGasto)),
    reembolsavel: somar(meses.map((m) => m.reembolsavel)),
    excedente: somar(meses.map((m) => m.excedente)),
    adicional,
    adicionalUsado: somar(meses.map((m) => m.adicionalUsado)),
    solicitado: somar(meses.map((m) => m.solicitado)),
    reembolsado: somar(meses.map((m) => m.reembolsado)),
    glosado: somar(meses.map((m) => m.glosado)),
  }
}

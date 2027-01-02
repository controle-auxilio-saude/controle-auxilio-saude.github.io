import { competencia, mesDe, ultimoDiaDoMes } from './datas'
import { centavos, menor, reais, somar, subtrair } from './dinheiro'
import { recebidoNoPeriodo } from './recebimentos'
import type { Despesa, Limite, LimiteAdicional, Recebimento } from './tipos'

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
  const comp = competencia(ano, mes)
  // D-037: o valor "só neste mês" vence; no mesmo mês de início, o do titular vence o geral
  const proprioAntes = (a: Limite, b: Limite) => Number(Boolean(b.titular_id)) - Number(Boolean(a.titular_id))
  const ativos = limites.filter((l) => !l.deleted)
  const doMes = ativos.filter((l) => l.so_mes && l.inicio_vigencia.startsWith(comp)).sort(proprioAntes)
  if (doMes.length) return doMes[0].valor
  const vigentes = ativos
    .filter((l) => !l.so_mes && l.inicio_vigencia <= fim)
    .sort((a, b) => b.inicio_vigencia.slice(0, 7).localeCompare(a.inicio_vigencia.slice(0, 7)) || proprioAntes(a, b) || b.inicio_vigencia.localeCompare(a.inicio_vigencia))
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
  /**
   * O que passou do limite. Modo padrão: não gera crédito nem saldo (IN 334/2026, art. 10, § 8º).
   * Modo "acumula no ano": saldo que passa para o mês seguinte (D-029).
   */
  excedente: number
  /** Saldo vindo dos meses anteriores (só no modo "acumula no ano"; senão 0). */
  saldoAnterior: number
  /** Parte do excedente coberta pela verba extra do ano (art. 10, §§ 4º a 7º; D-033). */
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
  /** Não reembolsável no ano. No modo "acumula no ano", é o saldo que sobra em 31/12. Sempre: gasto = reembolsável + excedente. */
  excedente: number
  /** true quando o excedente acumula dentro do ano (opção do usuário; D-029). */
  acumulaNoAno: boolean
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

/**
 * Valor solicitado de uma despesa: o informado no formulário; se não foi informado, o valor pago
 * (a despesa lançada conta como pedida). Despesa cancelada não conta. Ver D-034.
 */
export function solicitadoDe(d: Despesa): number {
  if (d.deleted || d.status === 'cancelado') return 0
  return d.valor_solicitado ?? d.valor_pago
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
    saldoAnterior: 0,
    adicionalUsado: 0,
    solicitado: somar(doMes.map(solicitadoDe)),
    reembolsado: somar(doMes.map((d) => d.valor_reembolsado)),
    glosado: somar(doMes.map((d) => d.valor_glosado)),
    situacao: situacaoDo(doMes),
  }
}

export const AVISO_ACUMULA_NO_ANO =
  'Modo escolhido por você: o excedente vira saldo para os meses seguintes do mesmo ano e zera em 31/12; a sobra do limite não passa. A IN 334/2026, art. 10, § 8º, diz que o excedente "não gera crédito, saldo acumulado nem direito à transferência de valores para exercício financeiro subsequente". Confira a prática com a DGP/PF.'

export interface OpcoesResumo {
  /** O excedente passa para os meses seguintes do mesmo ano (D-029). Padrão: false (IN 334/2026, art. 10, § 8º). */
  acumularNoAno?: boolean
  /**
   * Recebimentos (tela Recebidos). Se houver algum no ano, o "reembolsado" de cada mês passa a ser
   * a soma do que foi recebido para aquele mês (mês de referência ou, sem ele, mês do recebimento). D-034.
   */
  recebimentos?: Recebimento[]
}

/**
 * Resumo anual.
 * - Padrão: cada mês é independente; o excedente nunca passa para o seguinte (art. 10, § 8º).
 * - Opção "acumula no ano" (D-029): o que passa do limite vira saldo para os meses seguintes do
 *   mesmo ano, reembolsável até o limite de cada mês; o que sobrar em dezembro não passa para o ano
 *   seguinte (§ 8º, "exercício financeiro subsequente").
 * Em ambos, o limite adicional (art. 10, § 4º) é uma verba extra do ano que cobre o excedente do
 * próprio ano (pedido do responsável, D-033), sem alterar o limite mensal (§ 7º):
 * no padrão, o excedente de janeiro a dezembro, nessa ordem; no "acumula", o saldo que sobra em dezembro.
 */
export function resumoAno(despesas: Despesa[], limites: Limite[], adicionais: LimiteAdicional[], ano: number, opcoes: OpcoesResumo = {}): ResumoAno {
  const acumula = Boolean(opcoes.acumularNoAno)
  const meses = Array.from({ length: 12 }, (_, i) => resumoMes(despesas, limites, ano, i + 1))
  const adicional = somar(adicionais.filter((a) => !a.deleted && a.ano === ano).map((a) => a.valor))
  let saldoAdicional = centavos(adicional)
  let saldo = 0 // centavos acumulados (só no modo acumula)
  for (const m of meses) {
    if (acumula) {
      m.saldoAnterior = reais(saldo)
      const pendente = saldo + centavos(m.totalGasto)
      const reemb = Math.min(pendente, centavos(m.limite))
      m.reembolsavel = reais(reemb)
      m.excedente = reais(pendente - reemb)
    }
    // padrão: o excedente de cada mês se perde, então o extra cobre mês a mês (jan → dez);
    // acumula no ano: o excedente segue como saldo, e só o que sobra em dezembro se perderia.
    if (!acumula || mesDe(m.competencia) === 12) {
      const usado = Math.min(saldoAdicional, centavos(m.excedente))
      saldoAdicional -= usado
      m.adicionalUsado = reais(usado)
      m.reembolsavel = reais(centavos(m.reembolsavel) + usado)
      m.excedente = reais(centavos(m.excedente) - usado)
    }
    if (acumula) saldo = centavos(m.excedente)
  }
  if (opcoes.recebimentos && recebidoNoPeriodo(opcoes.recebimentos, ano).quantidade > 0) {
    for (const m of meses) m.reembolsado = recebidoNoPeriodo(opcoes.recebimentos, ano, m.mes).total
  }
  const reembolsavel = somar(meses.map((m) => m.reembolsavel))
  const totalGasto = somar(meses.map((m) => m.totalGasto))
  return {
    ano,
    meses,
    totalGasto,
    reembolsavel,
    excedente: acumula ? reais(saldo) : somar(meses.map((m) => m.excedente)),
    acumulaNoAno: acumula,
    adicional,
    adicionalUsado: somar(meses.map((m) => m.adicionalUsado)),
    solicitado: somar(meses.map((m) => m.solicitado)),
    reembolsado: somar(meses.map((m) => m.reembolsado)),
    glosado: somar(meses.map((m) => m.glosado)),
  }
}

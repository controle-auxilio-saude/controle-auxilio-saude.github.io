import { anoDe, competenciaDe, mesDe } from './datas'
import { somar, subtrair } from './dinheiro'
import type { Despesa, FormaRecebimento, Recebimento } from './tipos'

/** Formas de recebimento (controle pessoal do usuário; não vêm das normas). */
export const FORMAS_RECEBIMENTO: Record<FormaRecebimento, string> = {
  contracheque: 'Contracheque',
  ted: 'TED',
  ordem_bancaria: 'Ordem bancária',
  outro: 'Outro',
}

export interface ResumoRecebimentos {
  ano: number
  total: number
  quantidade: number
  porForma: Array<{ forma: FormaRecebimento; rotulo: string; valor: number }>
  /** Recebido por mês do recebimento (índice 0 = janeiro). */
  porMes: number[]
  /** Soma dos "valores reembolsados" informados nas despesas do ano (pela competência). */
  reembolsadoNasDespesas: number
  /** Recebido − reembolsado informado nas despesas. Diferente de zero indica algo a conferir. */
  diferenca: number
}

export function resumoRecebimentos(recebimentos: Recebimento[], despesas: Despesa[], ano: number): ResumoRecebimentos {
  const doAno = recebimentos.filter((r) => !r.deleted && anoDe(r.data_recebimento) === ano)
  const total = somar(doAno.map((r) => r.valor))
  const reembolsadoNasDespesas = somar(despesas.filter((d) => !d.deleted && anoDe(d.competencia) === ano).map((d) => d.valor_reembolsado))
  return {
    ano,
    total,
    quantidade: doAno.length,
    porForma: (Object.keys(FORMAS_RECEBIMENTO) as FormaRecebimento[])
      .map((f) => ({ forma: f, rotulo: FORMAS_RECEBIMENTO[f], valor: somar(doAno.filter((r) => r.forma === f).map((r) => r.valor)) }))
      .filter((x) => x.valor > 0),
    porMes: Array.from({ length: 12 }, (_, i) => somar(doAno.filter((r) => mesDe(r.data_recebimento) === i + 1).map((r) => r.valor))),
    reembolsadoNasDespesas,
    diferenca: subtrair(total, reembolsadoNasDespesas),
  }
}

/** Mês a que o recebimento se refere: o "mês de referência" informado; senão, o mês em que caiu. */
export const competenciaDoRecebimento = (r: Recebimento): string => r.competencia_referencia || competenciaDe(r.data_recebimento)

/** Soma dos recebimentos pelo mês a que se referem (ano e mês opcionais). */
export function recebidoNoPeriodo(recebimentos: Recebimento[], ano?: number, mes?: number): { total: number; quantidade: number } {
  const doPeriodo = recebimentos.filter((r) => {
    if (r.deleted) return false
    const comp = competenciaDoRecebimento(r)
    return (!ano || anoDe(comp) === ano) && (!mes || mesDe(comp) === mes)
  })
  return { total: somar(doPeriodo.map((r) => r.valor)), quantidade: doPeriodo.length }
}

/** Falta receber: o que foi lançado menos o que já foi recebido; nunca negativo. D-036 */
export function faltaReceber(totalLancado: number, totalRecebido: number): number {
  return Math.max(0, subtrair(totalLancado, totalRecebido))
}

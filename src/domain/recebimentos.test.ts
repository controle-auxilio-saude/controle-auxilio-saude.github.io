import { describe, expect, it } from 'vitest'
import { novaDespesa } from './fabrica'
import { relatorioIR } from './irpf'
import { resumoRecebimentos, faltaReceber } from './recebimentos'
import type { Recebimento } from './tipos'

const rec = (valor: number, data: string, forma: Recebimento['forma'] = 'contracheque', deleted = false): Recebimento => ({ id: crypto.randomUUID(), user_id: 'u', data_recebimento: data, valor, forma, competencia_referencia: null, observacoes: null, deleted })

describe('valores recebidos', () => {
  const lista = [rec(1300, '2026-05-10'), rec(813.81, '2026-06-10', 'ted'), rec(500, '2026-06-20', 'ordem_bancaria'), rec(999, '2025-12-30'), rec(50, '2026-07-01', 'ted', true)]
  const despesas = [novaDespesa({ user_id: 'u', data_despesa: '2026-04-05', valor_pago: 2000, valor_reembolsado: 1300 })]

  it('soma o ano pela data do recebimento, por forma e por mês, sem os excluídos', () => {
    const r = resumoRecebimentos(lista, despesas, 2026)
    expect(r.total).toBe(2613.81)
    expect(r.quantidade).toBe(3)
    expect(r.porForma).toEqual([
      { forma: 'contracheque', rotulo: 'Contracheque', valor: 1300 },
      { forma: 'ted', rotulo: 'TED', valor: 813.81 },
      { forma: 'ordem_bancaria', rotulo: 'Ordem bancária', valor: 500 },
    ])
    expect(r.porMes[4]).toBe(1300)
    expect(r.porMes[5]).toBe(1313.81)
    expect(r.porMes[6]).toBe(0)
  })

  it('compara com o reembolsado informado nas despesas', () => {
    const r = resumoRecebimentos(lista, despesas, 2026)
    expect(r.reembolsadoNasDespesas).toBe(1300)
    expect(r.diferenca).toBe(1313.81)
  })

  it('o relatório de IR usa os valores recebidos quando existem', () => {
    expect(relatorioIR(despesas, 2026, { nome: 'T', cpf: null }, [], null, lista).totalAuxilioRecebido).toBe(2613.81)
    expect(relatorioIR(despesas, 2026, { nome: 'T', cpf: null }, [], null, []).totalAuxilioRecebido).toBe(1300)
  })
})

describe('falta a receber = reembolsável − recebido (D-036)', () => {
  it('subtrai o recebido do reembolsável, sem erro de centavos e sem ficar negativo', () => {
    expect(faltaReceber(10267.81, 5691.97)).toBe(4575.84)
    expect(faltaReceber(500, 0)).toBe(500)
    expect(faltaReceber(300, 320)).toBe(0)
  })
})

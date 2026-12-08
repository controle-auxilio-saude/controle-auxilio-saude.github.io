import { describe, expect, it } from 'vitest'
import { novaDespesa } from './fabrica'
import { resumoAno, solicitadoDe } from './limites'
import { reembolsadoDosRecebidos, totais } from './painel'
import type { Limite, Recebimento } from './tipos'

const U = 'u1'
const limites: Limite[] = [{ id: 'l', user_id: U, valor: 1300, inicio_vigencia: '2026-01-01', fonte: null }]
const desp = (valor: number, data: string, extra: object = {}) => novaDespesa({ user_id: U, valor_pago: valor, data_despesa: data, ...extra })
const rec = (valor: number, data: string, ref: string | null = null): Recebimento => ({ id: crypto.randomUUID(), user_id: U, valor, data_recebimento: data, forma: 'contracheque', competencia_referencia: ref, observacoes: null })

describe('solicitado e reembolsado ligados ao que foi lançado e recebido (D-034)', () => {
  it('solicitado: valor pago quando não informado; o informado vale; cancelada não conta', () => {
    expect(solicitadoDe(desp(200, '2026-03-01'))).toBe(200)
    expect(solicitadoDe(desp(200, '2026-03-01', { valor_solicitado: 150 }))).toBe(150)
    expect(solicitadoDe(desp(200, '2026-03-01', { status: 'cancelado' }))).toBe(0)
  })

  it('resumo do ano: solicitado do mês soma as despesas lançadas e reembolsado vem dos Recebidos', () => {
    const ds = [desp(800, '2026-03-05'), desp(700, '2026-03-20'), desp(300, '2026-04-10')]
    // pagamento de março caiu em abril, com mês de referência; o de abril caiu em maio, sem referência
    const rs = [rec(1300, '2026-04-25', '2026-03'), rec(250, '2026-05-25')]
    const a = resumoAno(ds, limites, [], 2026, { recebimentos: rs })
    expect(a.meses[2]).toMatchObject({ solicitado: 1500, reembolsado: 1300 })
    expect(a.meses[3]).toMatchObject({ solicitado: 300, reembolsado: 0 })
    expect(a.meses[4]).toMatchObject({ reembolsado: 250 })
    expect([a.solicitado, a.reembolsado]).toEqual([1800, 1550])
  })

  it('sem recebimentos no ano, o reembolsado continua sendo o informado nas despesas', () => {
    const ds = [desp(500, '2026-03-05', { valor_reembolsado: 400 })]
    expect(resumoAno(ds, limites, [], 2026, { recebimentos: [] }).meses[2].reembolsado).toBe(400)
  })

  it('painel: usa os Recebidos do período, exceto com filtro por despesa', () => {
    const ds = [desp(500, '2026-03-05')]
    const rs = [rec(450, '2026-04-25', '2026-03')]
    expect(totais(ds, reembolsadoDosRecebidos(rs, { ano: 2026 }))).toMatchObject({ solicitado: 500, reembolsado: 450 })
    expect(reembolsadoDosRecebidos(rs, { ano: 2026, mes: 3 })).toBe(450)
    expect(reembolsadoDosRecebidos(rs, { ano: 2026, mes: 4 })).toBeNull()
    expect(reembolsadoDosRecebidos(rs, { ano: 2026, categoria: 'consultas' })).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { novaDespesa } from './fabrica'
import { resumoAno } from './limites'
import type { Limite, LimiteAdicional, Recebimento, Titular } from './tipos'
import { daSelecao, FAMILIA, nomeTitular, ordenarTitulares, principal, resumoDaSelecao, selecaoValida, titularDoRegistro } from './titulares'

const U = 'u1'
const tit = (id: string, ordem: number, nome: string | null = null, extra: Partial<Titular> = {}): Titular => ({ id, user_id: U, nome, ordem, matricula: null, cpf: null, situacao: 'ativo', renuncia_per_capita: false, cnpjs_vinculados: [], ...extra })
const DIOGO = tit('t-diogo', 0, null)
const GLEICE = tit('t-gleice', 1, 'Gleice')
const ts = [GLEICE, DIOGO]
const limites: Limite[] = [{ id: 'l', user_id: U, valor: 1300, inicio_vigencia: '2026-01-01', fonte: null }]
const desp = (valor: number, data: string, titular_id: string | null = null) => novaDespesa({ user_id: U, valor_pago: valor, data_despesa: data, titular_id })
const rec = (valor: number, data: string, titular_id: string | null = null): Recebimento => ({ id: crypto.randomUUID(), user_id: U, valor, data_recebimento: data, forma: 'contracheque', competencia_referencia: null, observacoes: null, titular_id })

describe('vários titulares na mesma conta (D-035)', () => {
  it('ordena pela ordem e o principal é o de ordem 0; excluídos ficam de fora', () => {
    expect(ordenarTitulares([...ts, tit('t-x', 2, 'X', { deleted: true })]).map((t) => t.id)).toEqual(['t-diogo', 't-gleice'])
    expect(principal(ts)?.id).toBe('t-diogo')
    expect(principal([])).toBeNull()
  })

  it('registro sem titular_id, ou com titular desconhecido, é do principal', () => {
    expect(titularDoRegistro({ titular_id: null }, ts)).toBe('t-diogo')
    expect(titularDoRegistro({}, ts)).toBe('t-diogo')
    expect(titularDoRegistro({ titular_id: 't-sumiu' }, ts)).toBe('t-diogo')
    expect(titularDoRegistro({ titular_id: 't-gleice' }, ts)).toBe('t-gleice')
  })

  it('nome: o informado; no principal sem nome, o primeiro nome do perfil', () => {
    expect(nomeTitular(GLEICE, ts, 'Diogo Silva')).toBe('Gleice')
    expect(nomeTitular(DIOGO, ts, 'Diogo Silva')).toBe('Diogo')
    expect(nomeTitular(DIOGO, ts, '')).toBe('Titular')
    expect(nomeTitular(tit('t-3', 2), [...ts, tit('t-3', 2)], 'Diogo')).toBe('Titular 3')
  })

  it('seleção: Família só com mais de um titular; id inválido volta ao padrão', () => {
    expect(selecaoValida(FAMILIA, ts)).toBe(FAMILIA)
    expect(selecaoValida('t-gleice', ts)).toBe('t-gleice')
    expect(selecaoValida('t-sumiu', ts)).toBe(FAMILIA)
    expect(selecaoValida(FAMILIA, [DIOGO])).toBe('t-diogo')
    expect(selecaoValida(null, [DIOGO])).toBe('t-diogo')
  })

  it('filtra os registros da pessoa escolhida; Família traz todos', () => {
    const ds = [desp(100, '2026-03-01'), desp(200, '2026-03-02', 't-gleice'), desp(300, '2026-03-03', 't-diogo')]
    expect(daSelecao(ds, 't-diogo', ts).map((d) => d.valor_pago)).toEqual([100, 300])
    expect(daSelecao(ds, 't-gleice', ts).map((d) => d.valor_pago)).toEqual([200])
    expect(daSelecao(ds, FAMILIA, ts)).toHaveLength(3)
    // com um titular só, tudo é dele
    expect(daSelecao(ds, 't-diogo', [DIOGO])).toHaveLength(3)
  })

  it('cada titular tem o próprio limite; a Família soma os resumos (não junta os gastos num limite só)', () => {
    // Diogo gasta 2.000 (passa 700); Gleice gasta 500 (sobra que não passa)
    const ds = [desp(2000, '2026-03-05'), desp(500, '2026-03-06', 't-gleice')]
    const d = resumoDaSelecao(ds, limites, [], 2026, {}, ts, 't-diogo')
    const g = resumoDaSelecao(ds, limites, [], 2026, {}, ts, 't-gleice')
    const f = resumoDaSelecao(ds, limites, [], 2026, {}, ts, FAMILIA)
    expect(d.meses[2]).toMatchObject({ totalGasto: 2000, limite: 1300, reembolsavel: 1300, excedente: 700 })
    expect(g.meses[2]).toMatchObject({ totalGasto: 500, limite: 1300, reembolsavel: 500, excedente: 0 })
    expect(f.meses[2]).toMatchObject({ totalGasto: 2500, limite: 2600, reembolsavel: 1800, excedente: 700, quantidade: 2 })
    expect([f.totalGasto, f.reembolsavel, f.excedente]).toEqual([2500, 1800, 700])
    // se fosse um limite só para os dois, o reembolsável seria 2.500 — não é o caso
    expect(resumoAno(ds, limites, [], 2026).meses[2].reembolsavel).toBe(1300)
  })

  it('verba extra e recebimentos de cada titular ficam com ele', () => {
    const ds = [desp(2000, '2026-03-05'), desp(2000, '2026-03-06', 't-gleice')]
    const adic: LimiteAdicional[] = [{ id: 'a', user_id: U, ano: 2026, valor: 300, ato: null, titular_id: 't-gleice' }]
    const rs = [rec(1000, '2026-04-25'), rec(400, '2026-04-25', 't-gleice')]
    const d = resumoDaSelecao(ds, limites, adic, 2026, { recebimentos: rs }, ts, 't-diogo')
    const g = resumoDaSelecao(ds, limites, adic, 2026, { recebimentos: rs }, ts, 't-gleice')
    const f = resumoDaSelecao(ds, limites, adic, 2026, { recebimentos: rs }, ts, FAMILIA)
    expect([d.adicionalUsado, d.reembolsavel, d.reembolsado]).toEqual([0, 1300, 1000])
    expect([g.adicionalUsado, g.reembolsavel, g.reembolsado]).toEqual([300, 1600, 400])
    expect([f.adicional, f.adicionalUsado, f.reembolsavel, f.reembolsado]).toEqual([300, 300, 2900, 1400])
  })

  it('situação do mês na Família: aberto se algum estiver aberto; pago só se todos pagos', () => {
    const ds = [novaDespesa({ user_id: U, valor_pago: 10, data_despesa: '2026-05-01', status: 'liberado' }), novaDespesa({ user_id: U, valor_pago: 10, data_despesa: '2026-05-02', status: 'lancado', titular_id: 't-gleice' })]
    expect(resumoDaSelecao(ds, limites, [], 2026, {}, ts, FAMILIA).meses[4].situacao).toBe('aberto')
    const pagos = ds.map((d) => ({ ...d, status: 'liberado' as const }))
    expect(resumoDaSelecao(pagos, limites, [], 2026, {}, ts, FAMILIA).meses[4].situacao).toBe('pago')
  })
})

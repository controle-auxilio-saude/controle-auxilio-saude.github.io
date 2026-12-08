import { describe, expect, it } from 'vitest'
import { classificar } from './classificacao'
import { idadeEm, lerData, mesesEntre } from './datas'
import { validarDependente } from './dependentes'
import { formatarBRL, lerValor, somar } from './dinheiro'
import { novaDespesa } from './fabrica'
import { relatorioIR, tabelaIrpfPadrao } from './irpf'
import { limiteVigente, resumoAno, resumoMes } from './limites'
import { gerarObservacao } from './observacao'
import { filtrar, porCategoria, porMes, textoDestaque, topPrestadores, totais } from './painel'
import type { Dependente, Limite, LimiteAdicional, Titular } from './tipos'
import { encontrarDuplicatas, validarDespesa } from './validacoes'

const U = 'u1'
const lim = (valor: number, inicio: string): Limite => ({ id: crypto.randomUUID(), user_id: U, valor, inicio_vigencia: inicio, fonte: null })
const desp = (valor: number, data: string, extra: Parameters<typeof novaDespesa>[0] | object = {}) => novaDespesa({ user_id: U, valor_pago: valor, data_despesa: data, ...extra })
const dep = (p: Partial<Dependente>): Dependente => ({ id: crypto.randomUUID(), user_id: U, nome: 'Dep', cpf: null, data_nascimento: null, tipo: 'filho', invalido_pcd: false, estudante: false, observacoes: null, ...p })

describe('limite mensal com excedente sem saldo acumulado (IN 334, art. 10)', () => {
  const limites = [lim(1300, '2026-01-01')]

  it('exemplo do pedido: jan R$ 2.000 e fev R$ 800 com limite de R$ 1.300', () => {
    const ds = [desp(1200, '2026-01-05'), desp(800, '2026-01-20'), desp(800, '2026-02-10')]
    const ano = resumoAno(ds, limites, [], 2026)
    const [jan, fev] = ano.meses
    expect([jan.totalGasto, jan.limite, jan.reembolsavel, jan.excedente]).toEqual([2000, 1300, 1300, 700])
    // o excedente de janeiro não passa para fevereiro
    expect([fev.totalGasto, fev.limite, fev.reembolsavel, fev.excedente]).toEqual([800, 1300, 800, 0])
    expect([ano.totalGasto, ano.reembolsavel, ano.excedente]).toEqual([2800, 2100, 700])
  })

  it('mês sem lançamentos: tudo zero e situação "aberto"', () => {
    const m = resumoMes([], limites, 2026, 3)
    expect(m).toMatchObject({ quantidade: 0, totalGasto: 0, reembolsavel: 0, excedente: 0, limite: 1300, situacao: 'aberto' })
  })

  it('troca do limite no meio do ano: cada mês usa o limite vigente na época', () => {
    const hist = [lim(1300, '2026-01-01'), lim(1500, '2026-07-01')]
    expect(limiteVigente(hist, 2026, 6)).toBe(1300)
    expect(limiteVigente(hist, 2026, 7)).toBe(1500)
    const ds = [desp(1500, '2026-06-10'), desp(1500, '2026-07-10')]
    const ano = resumoAno(ds, hist, [], 2026)
    expect(ano.meses[5]).toMatchObject({ reembolsavel: 1300, excedente: 200 })
    expect(ano.meses[6]).toMatchObject({ reembolsavel: 1500, excedente: 0 })
  })

  it('limite com início no meio do mês vale para aquele mês (D-014); antes de qualquer limite, zero', () => {
    const hist = [lim(1300, '2026-04-06')]
    expect(limiteVigente(hist, 2026, 3)).toBe(0)
    expect(limiteVigente(hist, 2026, 4)).toBe(1300)
  })

  it('verba extra cobre o excedente de qualquer mês do ano, sem mudar o limite mensal (art. 10, §§ 4º e 7º; D-033)', () => {
    const adic: LimiteAdicional[] = [{ id: 'a', user_id: U, ano: 2026, valor: 500, ato: null }]
    const ds = [desp(2000, '2026-12-10'), desp(2000, '2026-03-10')]
    const ano = resumoAno(ds, limites, adic, 2026)
    // março vem antes: usa o extra primeiro
    expect(ano.meses[2]).toMatchObject({ limite: 1300, adicionalUsado: 500, reembolsavel: 1800, excedente: 200 })
    expect(ano.meses[11]).toMatchObject({ adicionalUsado: 0, reembolsavel: 1300, excedente: 700 })
    expect(ano.adicionalUsado).toBe(500)
    expect(ano.reembolsavel).toBe(3100)
    // outro ano não usa o extra de 2026
    expect(resumoAno([desp(2000, '2027-03-10')], limites, adic, 2027).adicionalUsado).toBe(0)
  })

  it('verba extra é um saldo único do ano, consumido em ordem', () => {
    const adic: LimiteAdicional[] = [{ id: 'a', user_id: U, ano: 2026, valor: 500, ato: null }]
    const ds = [desp(1700, '2026-11-10'), desp(1700, '2026-12-10')]
    const ano = resumoAno(ds, limites, adic, 2026)
    expect(ano.meses[10].adicionalUsado).toBe(400)
    expect(ano.meses[11].adicionalUsado).toBe(100)
  })

  it('situação do mês: aberto, solicitado, pago', () => {
    const base = { competencia: '2026-05' }
    expect(resumoMes([desp(10, '2026-05-01', { ...base, status: 'lancado' })], limites, 2026, 5).situacao).toBe('aberto')
    expect(resumoMes([desp(10, '2026-05-01', { ...base, status: 'em_analise' })], limites, 2026, 5).situacao).toBe('solicitado')
    expect(resumoMes([desp(10, '2026-05-01', { ...base, status: 'liberado' })], limites, 2026, 5).situacao).toBe('pago')
  })

  it('despesas excluídas não entram', () => {
    expect(resumoMes([desp(500, '2026-05-01', { deleted: true })], limites, 2026, 5).totalGasto).toBe(0)
  })
})

describe('opção: excedente acumula dentro do ano (D-029)', () => {
  const limites = [lim(1300, '2026-01-01')]
  const op = { acumularNoAno: true }

  it('janeiro R$ 2.000 e fevereiro R$ 800: o saldo de janeiro é reembolsado em fevereiro', () => {
    const ds = [desp(2000, '2026-01-05'), desp(800, '2026-02-10')]
    const a = resumoAno(ds, limites, [], 2026, op)
    expect(a.acumulaNoAno).toBe(true)
    expect(a.meses[0]).toMatchObject({ saldoAnterior: 0, reembolsavel: 1300, excedente: 700 })
    expect(a.meses[1]).toMatchObject({ saldoAnterior: 700, reembolsavel: 1300, excedente: 200 })
    expect(a.meses[2]).toMatchObject({ saldoAnterior: 200, totalGasto: 0, reembolsavel: 200, excedente: 0 })
    expect([a.totalGasto, a.reembolsavel, a.excedente]).toEqual([2800, 2800, 0])
  })

  it('a sobra do limite não passa: só o excedente passa para o mês seguinte', () => {
    // fevereiro gasta 800 de 1.300 (sobra 500); março gasta 2.000: reembolsa só 1.300, não 1.800
    const ds = [desp(800, '2026-02-10'), desp(2000, '2026-03-10'), desp(0.01, '2026-04-01')]
    const a = resumoAno(ds, limites, [], 2026, op)
    expect(a.meses[1]).toMatchObject({ reembolsavel: 800, excedente: 0 })
    expect(a.meses[2]).toMatchObject({ saldoAnterior: 0, reembolsavel: 1300, excedente: 700 })
    // o excedente de março passa para abril
    expect(a.meses[3]).toMatchObject({ saldoAnterior: 700, reembolsavel: 700.01, excedente: 0 })
  })

  it('o saldo não passa de dezembro para o ano seguinte', () => {
    const ds = [desp(5000, '2026-12-05')]
    const a = resumoAno(ds, limites, [], 2026, op)
    expect(a.meses[11]).toMatchObject({ reembolsavel: 1300, excedente: 3700 })
    expect(a.excedente).toBe(3700) // perdido em 31/12
    expect(resumoAno(ds, limites, [], 2027, op).meses[0].saldoAnterior).toBe(0)
  })

  it('o saldo usa o limite vigente de cada mês, e a verba extra cobre o saldo que sobra em dezembro', () => {
    const hist = [lim(1300, '2026-01-01'), lim(1500, '2026-07-01')]
    const adic: LimiteAdicional[] = [{ id: 'a', user_id: U, ano: 2026, valor: 1000, ato: null }]
    const ds = [desp(3000, '2026-06-10'), desp(9000, '2026-11-10')]
    const a = resumoAno(ds, hist, adic, 2026, op)
    expect(a.meses[5]).toMatchObject({ reembolsavel: 1300, excedente: 1700 })
    expect(a.meses[6]).toMatchObject({ saldoAnterior: 1700, reembolsavel: 1500, excedente: 200 })
    expect(a.meses[7]).toMatchObject({ saldoAnterior: 200, reembolsavel: 200, excedente: 0 })
    // novembro: 9.000 → 1.500 do limite; saldo 7.500 vai para dezembro
    expect(a.meses[10]).toMatchObject({ reembolsavel: 1500, adicionalUsado: 0, excedente: 7500 })
    // dezembro: 1.500 do limite + 1.000 da verba extra; 5.000 se perdem em 31/12
    expect(a.meses[11]).toMatchObject({ saldoAnterior: 7500, reembolsavel: 2500, adicionalUsado: 1000, excedente: 5000 })
    expect(a.totalGasto).toBe(a.reembolsavel + a.excedente)
  })

  it('sem a opção, nada muda (IN 334/2026, art. 10, § 8º)', () => {
    const ds = [desp(2000, '2026-01-05'), desp(800, '2026-02-10')]
    const a = resumoAno(ds, limites, [], 2026)
    expect(a.acumulaNoAno).toBe(false)
    expect([a.reembolsavel, a.excedente, a.meses[1].saldoAnterior]).toEqual([2100, 700, 0])
  })
})

describe('dependentes por idade (IN 334, art. 5º)', () => {
  const ref = '2026-12-01'
  it('filho menor de 21 é aceito', () => {
    expect(validarDependente(dep({ data_nascimento: '2010-01-01' }), 'ativo', ref)).toEqual([])
  })
  it('filho de 22 anos só se estudante', () => {
    expect(validarDependente(dep({ data_nascimento: '2004-06-01' }), 'ativo', ref)[0].nivel).toBe('erro')
    expect(validarDependente(dep({ data_nascimento: '2004-06-01', estudante: true }), 'ativo', ref)).toEqual([])
  })
  it('filho com 24 anos completos não é dependente, salvo inválido/PcD', () => {
    expect(validarDependente(dep({ data_nascimento: '2002-11-30', estudante: true }), 'ativo', ref)[0].texto).toContain('24')
    expect(validarDependente(dep({ data_nascimento: '1990-01-01', invalido_pcd: true }), 'ativo', ref)).toEqual([])
  })
  it('a véspera do aniversário de 21 ainda é menor de 21', () => {
    expect(idadeEm('2005-12-02', ref)).toBe(20)
    expect(validarDependente(dep({ data_nascimento: '2005-12-02' }), 'ativo', ref)).toEqual([])
  })
  it('enteado segue os mesmos requisitos do filho', () => {
    expect(validarDependente(dep({ tipo: 'enteado_tutelado_guarda', data_nascimento: '2003-01-01' }), 'ativo', ref)[0].ref).toContain('II, d')
  })
  it('pensionista não pode incluir dependentes (§ 3º)', () => {
    expect(validarDependente(dep({ tipo: 'conjuge' }), 'pensionista', ref)[0].ref).toBe('IN 334/2026, art. 5º, § 3º')
  })
  it('ascendente: avisa que só 1º grau (prevalece a IN sobre o resumo)', () => {
    expect(validarDependente(dep({ tipo: 'ascendente_1grau' }), 'ativo', ref)[0].texto).toContain('Avós não entram')
  })
})

describe('detecção de duplicidade (IN 334, art. 8º, V e VI)', () => {
  const filho = dep({ nome: 'Filho' })
  const base = { prestador_nome: 'Clínica Alfa', prestador_doc: '12.345.678/0001-90', numero_documento: '123' }
  const a = desp(300, '2026-05-10', base)

  it('mesmo prestador, documento, valor e data = duplicata', () => {
    const b = desp(300, '2026-05-10', { ...base, prestador_doc: '12345678000190' })
    expect(encontrarDuplicatas(b, [a])).toHaveLength(1)
    expect(encontrarDuplicatas(b, [a])[0].tipo).toBe('mesmo_beneficiario')
  })
  it('titular × dependente com o mesmo gasto = art. 8º, VI', () => {
    const b = desp(300, '2026-05-10', { ...base, beneficiario_id: filho.id })
    expect(encontrarDuplicatas(b, [a])[0].tipo).toBe('titular_dependente')
    expect(validarDespesa(b, { existentes: [a] }).find((x) => x.id.startsWith('dup'))?.ref).toBe('IN 334/2026, art. 8º, VI')
  })
  it('valor, data ou documento diferentes não são duplicata', () => {
    expect(encontrarDuplicatas(desp(301, '2026-05-10', base), [a])).toHaveLength(0)
    expect(encontrarDuplicatas(desp(300, '2026-05-11', base), [a])).toHaveLength(0)
    expect(encontrarDuplicatas(desp(300, '2026-05-10', { ...base, numero_documento: '124' }), [a])).toHaveLength(0)
  })
  it('ignora a própria despesa e as excluídas', () => {
    expect(encontrarDuplicatas(a, [a])).toHaveLength(0)
    expect(encontrarDuplicatas(desp(300, '2026-05-10', base), [{ ...a, deleted: true }])).toHaveLength(0)
  })
})

describe('outras validações da despesa', () => {
  const titular: Titular = { id: 't', user_id: U, matricula: null, cpf: '111.222.333-44', situacao: 'ativo', renuncia_per_capita: true, cnpjs_vinculados: ['99.888.777/0001-66'] }
  it('prestador = titular, cônjuge ou empresa deles (FAQ, art. 21 da Portaria)', () => {
    const conj = dep({ tipo: 'conjuge', nome: 'Maria Souza', cpf: '555.666.777-88' })
    expect(validarDespesa(desp(100, '2026-05-01', { prestador_doc: '11122233344' }), { titular }).some((a) => a.id === 'prestador-vinculado')).toBe(true)
    expect(validarDespesa(desp(100, '2026-05-01', { prestador_nome: 'maria souza' }), { titular, dependentes: [conj] }).some((a) => a.id === 'prestador-vinculado')).toBe(true)
    expect(validarDespesa(desp(100, '2026-05-01', { prestador_doc: '99888777000166' }), { titular }).some((a) => a.id === 'prestador-vinculado')).toBe(true)
  })
  it('estética (art. 8º, I), data anterior à inicial e prescrição vencida', () => {
    const d = desp(100, '2026-03-01', { observacoes: 'Aplicação de botox', subcategoria: 'medicamento-uso-continuo', categoria: 'medicamentos', checklist: { data_prescricao: '2025-01-15' } })
    const ids = validarDespesa(d, { dataInicial: '2026-04-06' }).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['estetica', 'antes-data-inicial', 'prescricao-vencida']))
  })
  it('armação sem lentes na mesma data gera aviso', () => {
    const arm = desp(300, '2026-05-01', { categoria: 'oculos', subcategoria: 'armacao' })
    expect(validarDespesa(arm, { existentes: [] }).some((a) => a.id === 'armacao-sem-lentes')).toBe(true)
    const lentes = desp(600, '2026-05-01', { categoria: 'oculos', subcategoria: 'oculos-lentes' })
    expect(validarDespesa(arm, { existentes: [lentes] }).some((a) => a.id === 'armacao-sem-lentes')).toBe(false)
  })
  it('solicitado maior que o pago e plano que já cobriu parte (art. 8º, V)', () => {
    const d = desp(500, '2026-05-01', { valor_solicitado: 300, checklist: { valor_coberto_plano: 300 } })
    expect(validarDespesa(d).map((a) => a.id)).toEqual(expect.arrayContaining(['plano-cobriu', 'solicitado-acima']))
  })
})

describe('classificação automática por palavras-chave', () => {
  it.each([
    ['Drogaria São Paulo', 'medicamentos'],
    ['FARMÁCIA POPULAR', 'medicamentos'],
    ['Smart Fit mensalidade', 'atividade_fisica'],
    ['Academia Corpo', 'atividade_fisica'],
    ['WELLHUB', 'atividade_fisica'],
    ['Laboratório Vida - hemograma', 'exames'],
    ['Clínica de Fisioterapia', 'fisioterapia'],
    ['Ótica Visão', 'oculos'],
    ['Unimed mensalidade', 'plano'],
    ['Vacina da gripe', 'vacinas'],
    ['Consulta Dr. João', 'consultas'],
  ])('%s → %s', (texto, cat) => {
    expect(classificar(texto)?.categoria).toBe(cat)
  })
  it('confiança alta para termo forte e nula sem termo', () => {
    expect(classificar('drogaria')?.confianca).toBe('alta')
    expect(classificar('xyz')).toBeNull()
  })
  it('"aba" só casa como palavra inteira', () => {
    expect(classificar('Terapia ABA')?.subcategoria).toBe('tea-aba')
    expect(classificar('Cabana Pilates')?.subcategoria).toBe('pilates')
  })
})

describe('valores e datas', () => {
  it('lê valores em formato brasileiro', () => {
    expect(lerValor('R$ 1.234,56')).toBe(1234.56)
    expect(lerValor('1.300')).toBe(1300)
    expect(lerValor('99.90')).toBe(99.9)
    expect(lerValor('abc')).toBeNull()
    expect(somar([0.1, 0.2])).toBe(0.3)
    expect(formatarBRL(1300)).toBe('R$ 1.300,00')
  })
  it('lê datas', () => {
    expect(lerData('05/03/2026')).toBe('2026-03-05')
    expect(lerData('2026-03-05')).toBe('2026-03-05')
    expect(lerData('31/02/2026')).toBeNull()
    expect(lerData(46086)).toBe('2026-03-05')
    expect(mesesEntre('2025-05-10', '2026-05-09')).toBe(11)
    expect(mesesEntre('2025-05-10', '2026-05-10')).toBe(12)
  })
})

describe('relatório de IR', () => {
  const conj = dep({ id: 'c1', tipo: 'conjuge', nome: 'Ana', cpf: '555.666.777-88' })
  const ds = [
    desp(500, '2026-05-01', { prestador_nome: 'Clínica A', prestador_doc: '11.111.111/0001-11', categoria: 'consultas', valor_reembolsado: 500 }),
    desp(300, '2026-06-01', { prestador_nome: 'Clínica A', prestador_doc: '11111111000111', categoria: 'consultas', valor_reembolsado: 200 }),
    desp(1000, '2026-07-01', { prestador_nome: 'Hospital B', prestador_doc: '22.222.222/0001-22', categoria: 'hospitalar' }),
    desp(400, '2026-07-01', { beneficiario_id: 'c1', prestador_nome: 'Ótica C', categoria: 'oculos', valor_reembolsado: 400 }),
    desp(999, '2025-12-31', { prestador_nome: 'Fora do ano', valor_reembolsado: 999 }),
  ]
  const r = relatorioIR(ds, 2026, { nome: 'Titular', cpf: '111.222.333-44' }, [conj])

  it('agrupa por beneficiário e por prestador, com líquido = pago − reembolsado', () => {
    expect(r.beneficiarios.map((b) => b.nome)).toEqual(['Titular', 'Ana'])
    const tit = r.beneficiarios[0]
    expect(tit.prestadores).toHaveLength(2)
    const a = tit.prestadores.find((p) => p.prestador === 'Clínica A')!
    expect([a.pago, a.reembolsado, a.liquido]).toEqual([800, 700, 100])
    expect([tit.pago, tit.reembolsado, tit.liquido]).toEqual([1800, 700, 1100])
    expect(r.beneficiarios[1].cpf).toBe('555.666.777-88')
  })
  it('totais do ano batem e despesas de outro ano ficam de fora', () => {
    expect([r.pago, r.reembolsado, r.liquido]).toEqual([2200, 1100, 1100])
    expect(r.totalAuxilioRecebido).toBe(1100)
  })
  it('nenhum código fixado; todas as categorias começam em "verificar"', () => {
    const t = tabelaIrpfPadrao()
    expect(Object.values(t).every((i) => i.dedutibilidade === 'verificar' && i.codigo === '')).toBe(true)
    expect(t.medicamentos.observacao).toContain('duvidosa')
  })
})

describe('painel', () => {
  const ds = [
    desp(600, '2026-01-10', { categoria: 'medicamentos', prestador_nome: 'Drogaria X', valor_solicitado: 600, valor_glosado: 60 }),
    desp(300, '2026-01-11', { categoria: 'consultas', prestador_nome: 'Clínica Y', valor_solicitado: 300 }),
    desp(100, '2026-02-01', { categoria: 'exames', prestador_nome: 'Lab Z', valor_solicitado: 1400 }),
  ]
  it('totais e taxa de glosa', () => {
    expect(totais(ds)).toMatchObject({ gasto: 1000, solicitado: 2300, glosado: 60, taxaGlosa: 2.6 })
  })
  it('pizza por categoria e texto de destaque', () => {
    const f = porCategoria(ds)
    expect(f.map((x) => [x.chave, x.percentual])).toEqual([['medicamentos', 60], ['consultas', 30], ['exames', 10]])
    expect(textoDestaque(f)).toBe('Neste período, seu maior gasto foi com Medicamentos (60% do total), seguido de Consultas e Exames.')
  })
  it('linha mensal marca solicitado acima do limite', () => {
    const m = porMes(ds, 2026, [lim(1300, '2026-01-01')])
    expect(m[0]).toMatchObject({ total: 900, medicamentos: 600, acimaDoLimite: false })
    expect(m[1].acimaDoLimite).toBe(true)
  })
  it('filtros e ranking de prestadores', () => {
    expect(filtrar(ds, { ano: 2026, mes: 1 })).toHaveLength(2)
    expect(filtrar(ds, { categoria: 'exames' })).toHaveLength(1)
    expect(topPrestadores(ds)[0].nome).toBe('Drogaria X')
  })
})

describe('campo Observação (Guia Ilustrado)', () => {
  it('lote com número, data e valor de cada documento', () => {
    const ds = [1, 2].map((i) => desp(150, `2026-05-0${i}`, { subcategoria: 'fisio-fono-to', numero_documento: `10${i}` }))
    expect(gerarObservacao(ds)).toBe(
      'Sessões de fisioterapia, fonoaudiologia e terapia ocupacional realizadas em 01/05/2026 e 02/05/2026\nNF 101 (01/05/2026, R$ 150,00) NF 102 (02/05/2026, R$ 150,00)\nTotal: R$ 300,00',
    )
  })
  it('exterior traz moeda, câmbio e valor convertido', () => {
    const d = desp(780, '2026-05-15', { subcategoria: 'consultas', exterior: true, moeda: 'USD', valor_original: 150, taxa_cambio: 5.2 })
    expect(gerarObservacao([d])).toContain('Despesa de USD 150,00 | Câmbio de 15/05/2026: R$ 5,20 | Valor convertido: R$ 780,00')
  })
})

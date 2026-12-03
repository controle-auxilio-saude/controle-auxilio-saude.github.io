import { Document, Packer, Paragraph, Table, TableCell, TableRow } from 'docx'
import { describe, expect, it } from 'vitest'
import { novaDespesa } from '@/domain/fabrica'
import type { Dependente } from '@/domain/tipos'
import { gerarModelo, lerPlanilha, lerWord, linhasFicticias } from './arquivos'
import { detectarMapeamento, extrairDeTexto, montarDespesas } from './importar'

const ctx = { userId: 'u1', dependentes: [] as Dependente[], existentes: [] }
const buf = async (b: Blob) => await b.arrayBuffer()

describe('importação de planilha', () => {
  it('o modelo com 20 linhas fictícias gera 20 despesas corretas', async () => {
    const tabela = lerPlanilha(await buf(gerarModelo(true)), 'modelo.xlsx')
    const mapa = detectarMapeamento(tabela.cabecalhos)
    expect(mapa).toMatchObject({ data: 0, valor: 1, prestador: 2, prestador_doc: 3, numero_documento: 4, categoria: 5, descricao: 6, beneficiario: 7 })
    const r = montarDespesas(tabela, mapa, ctx)
    expect(r).toHaveLength(20)
    expect(r.every((l) => l.erros.length === 0 && !l.duplicata)).toBe(true)
    expect(r.every((l) => l.despesa.prestador_doc === null)).toBe(true) // modelo de exemplo vem sem CNPJ
    const esperado = linhasFicticias()
    r.forEach((l, i) => {
      const [data, valor, prest, , nf] = esperado[i] as [string, number, string, string, string]
      const [d, m, a] = data.split('/')
      expect(l.despesa.data_despesa).toBe(`${a}-${m}-${d}`)
      expect(l.despesa.valor_pago).toBe(valor)
      expect(l.despesa.prestador_nome).toBe(prest)
      expect(l.despesa.numero_documento).toBe(nf)
      expect(l.despesa.competencia).toBe(`${a}-${m}`)
    })
    expect(r[0].despesa.categoria).toBe('medicamentos')
    expect(r[1].despesa.categoria).toBe('atividade_fisica')
    expect(r[4].despesa.categoria).toBe('plano')
    expect(r[0].confianca).toBe('alta')
  })

  it('CSV com ";" e cabeçalhos diferentes', () => {
    const csv = 'Dt;Vlr;Fornecedor;Histórico\n05/03/2026;R$ 1.234,56;Drogaria Sol;remédios\n06/03/2026;99,90;Smart Fit;mensalidade\n'
    const t = lerPlanilha(new TextEncoder().encode(csv).buffer as ArrayBuffer, 'x.csv')
    const r = montarDespesas(t, detectarMapeamento(t.cabecalhos), ctx)
    expect(r.map((l) => [l.despesa.valor_pago, l.despesa.categoria])).toEqual([[1234.56, 'medicamentos'], [99.9, 'atividade_fisica']])
  })

  it('aponta duplicatas (no arquivo e já existentes) e erros', () => {
    const t = { cabecalhos: ['Data', 'Valor', 'Prestador', 'NF'], linhas: [['05/03/2026', '100,00', 'Lab', '1'], ['05/03/2026', '100,00', 'Lab', '1'], ['xx', '0', 'Lab', '2']] }
    const existente = novaDespesa({ user_id: 'u1', data_despesa: '2026-03-05', valor_pago: 100, prestador_nome: 'Lab', numero_documento: '1' })
    const r = montarDespesas(t, detectarMapeamento(t.cabecalhos), { ...ctx, existentes: [existente] })
    expect(r.map((l) => l.duplicata)).toEqual([true, true, false])
    expect(r[2].erros).toEqual(['Data inválida', 'Valor inválido'])
  })

  it('beneficiário pelo nome do dependente', () => {
    const dep: Dependente = { id: 'd1', user_id: 'u1', nome: 'Ana Souza', cpf: null, data_nascimento: null, tipo: 'filho', invalido_pcd: false, estudante: false, observacoes: null }
    const t = { cabecalhos: ['Data', 'Valor', 'Paciente'], linhas: [['01/04/2026', '10', 'ana souza'], ['01/04/2026', '20', 'Titular']] }
    const r = montarDespesas(t, detectarMapeamento(t.cabecalhos), { ...ctx, dependentes: [dep] })
    expect(r.map((l) => l.despesa.beneficiario_id)).toEqual(['d1', null])
  })
})

describe('CPF/CNPJ inválido na importação', () => {
  it('não aceita o documento que não existe: a despesa entra sem ele, com aviso', () => {
    const t = { cabecalhos: ['Data', 'Valor', 'Prestador', 'CNPJ'], linhas: [['05/03/2026', '100,00', 'Lab A', '11.222.333/0001-80'], ['06/03/2026', '50,00', 'Lab B', '11222333000181'], ['07/03/2026', '20,00', 'Dr. C', '123.456.789-00']] }
    const r = montarDespesas(t, detectarMapeamento(t.cabecalhos), ctx)
    expect(r.map((l) => l.despesa.prestador_doc)).toEqual([null, '11.222.333/0001-81', null])
    expect(r[0].erros[0]).toMatch(/CNPJ inválido.*entra sem o CPF\/CNPJ/)
    expect(r[2].erros[0]).toMatch(/CPF inválido/)
    expect(r[1].erros).toEqual([])
  })
})

describe('importação de Word (.docx)', () => {
  it('tabela do Word', async () => {
    const cel = (t: string) => new TableCell({ children: [new Paragraph(t)] })
    const linha = (...c: string[]) => new TableRow({ children: c.map(cel) })
    const doc = new Document({
      sections: [{ children: [new Paragraph('Minhas despesas'), new Table({ rows: [linha('Data', 'Valor', 'Prestador', 'CNPJ'), linha('10/05/2026', 'R$ 300,00', 'Laboratório Alfa', '11.222.333/0001-81'), linha('11/05/2026', 'R$ 45,50', 'Drogaria Beta', '04.527.060/0001-18')] })] }],
    })
    const tabela = await lerWord(await (await Packer.toBlob(doc)).arrayBuffer())
    const r = montarDespesas(tabela, detectarMapeamento(tabela.cabecalhos), ctx)
    expect(r.map((l) => [l.despesa.data_despesa, l.despesa.valor_pago, l.despesa.categoria, l.despesa.prestador_doc])).toEqual([
      ['2026-05-10', 300, 'exames', '11.222.333/0001-81'],
      ['2026-05-11', 45.5, 'medicamentos', '04.527.060/0001-18'],
    ])
  })

  it('texto livre: data, valor, CPF/CNPJ e prestador por expressão regular', () => {
    const t = extrairDeTexto('Consulta Dr. João Silva CPF 529.982.247-25 em 03/02/2026 no valor de R$ 350,00\nlinha sem dados\n15/02/2026 - Ótica Visão - NF 4455 - R$ 1.200,00')
    const r = montarDespesas(t, detectarMapeamento(t.cabecalhos), ctx)
    expect(r.map((l) => [l.despesa.data_despesa, l.despesa.valor_pago, l.despesa.prestador_doc, l.despesa.numero_documento, l.despesa.categoria])).toEqual([
      ['2026-02-03', 350, '529.982.247-25', null, 'consultas'],
      ['2026-02-15', 1200, null, '4455', 'oculos'],
    ])
    expect(r[1].despesa.prestador_nome).toBe('Ótica Visão')
  })
})

import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { novaDespesa } from '@/domain/fabrica'
import { relatorioIR } from '@/domain/irpf'
import { resumoAno } from '@/domain/limites'
import { totais } from '@/domain/painel'
import { gerarArquivo } from './relatorio'
import { relatorioAnual, relatorioGeral, relatorioIRArquivo } from './relatorios'
import { nomeAnexo } from './zip'

const ds = [
  novaDespesa({ user_id: 'u', data_despesa: '2026-01-10', valor_pago: 1200, categoria: 'medicamentos', prestador_nome: 'Drogaria X', valor_solicitado: 1200, valor_reembolsado: 1000, valor_glosado: 200, glosa: 'parcial' }),
  novaDespesa({ user_id: 'u', data_despesa: '2026-01-20', valor_pago: 800, categoria: 'consultas', prestador_nome: 'Clínica Y' }),
  novaDespesa({ user_id: 'u', data_despesa: '2026-02-05', valor_pago: 800.5, categoria: 'exames', prestador_nome: 'Lab Z', valor_reembolsado: 800.5 }),
]
const t = totais(ds)

describe('exportações abrem e os totais batem com o painel', () => {
  it('Excel: a linha Total traz os mesmos valores do painel', async () => {
    const blob = await gerarArquivo(relatorioGeral(ds, ['Ano: 2026'], [], 'Titular'), 'xlsx')
    const wb = XLSX.read(await blob.arrayBuffer(), { type: 'array' })
    expect(wb.SheetNames).toEqual(['Resumo', 'Despesas'])
    const linhas = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Despesas, { header: 1 })
    const total = linhas.find((l) => l[0] === 'Total')!
    expect([total[7], total[8], total[9], total[10]]).toEqual([t.gasto, t.solicitado, t.reembolsado, t.glosado])
  })

  it('CSV com separador ";" e total igual ao painel', async () => {
    const blob = await gerarArquivo(relatorioGeral(ds, [], [], 'Titular'), 'csv')
    expect([...new Uint8Array((await blob.arrayBuffer()).slice(0, 3))]).toEqual([0xef, 0xbb, 0xbf]) // BOM UTF-8
    const txt = await blob.text()
    expect(txt).toContain('Total;;;;;;;2800,50;1200,00;1800,50;200,00')
    expect(txt).toContain('Aplicativo independente')
  })

  it('PDF é gerado', async () => {
    const b = await gerarArquivo(relatorioGeral(ds, [], [], 'Titular'), 'pdf')
    const cab = new TextDecoder().decode((await b.arrayBuffer()).slice(0, 5))
    expect(cab).toBe('%PDF-')
    expect(b.size).toBeGreaterThan(2000)
  })

  it('Word (.docx) abre e traz o total', async () => {
    const b = await gerarArquivo(relatorioGeral(ds, [], [], 'Titular'), 'docx')
    const mammoth = await import('mammoth')
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(await b.arrayBuffer()) })
    expect(value).toContain('R$ 2.800,50')
    expect(value).toContain('Aplicativo independente')
  })

  it('tabela anual: total do ano em Excel igual ao resumo', async () => {
    const r = resumoAno(ds, [{ id: 'l', user_id: 'u', valor: 1300, inicio_vigencia: '2026-01-01', fonte: null }], [], 2026)
    const wb = XLSX.read(await (await gerarArquivo(relatorioAnual(r), 'xlsx')).arrayBuffer(), { type: 'array' })
    const linhas = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 })
    const total = linhas.find((l) => l[0] === 'Total do ano')!
    expect([total[1], total[4], total[5]]).toEqual([2800.5, 2100.5, 700])
  })

  it('IR: uma aba por beneficiário mais a aba Resumo', async () => {
    const ir = relatorioIR(ds, 2026, { nome: 'Fulano', cpf: '000' }, [])
    const wb = XLSX.read(await (await gerarArquivo(relatorioIRArquivo(ir), 'xlsx')).arrayBuffer(), { type: 'array' })
    expect(wb.SheetNames).toEqual(['Resumo', 'Fulano'])
  })

  it('nome do anexo no ZIP segue AAAA-MM_beneficiario_categoria_prestador_valor', () => {
    expect(nomeAnexo(ds[0], { nome: 'foto.JPG' }, 'Ana Souza')).toBe('2026-01_ana-souza_medicamentos_drogaria-x_1200,00.jpg')
  })
})

import * as XLSX from 'xlsx'
import { CATEGORIAS } from '@/domain/categorias'
import { ORDEM_STATUS, STATUS } from '@/domain/status'
import { AVISO_INDEPENDENTE } from '@/domain/avisos'
import { extrairDeTexto, tabelasDoHtml, type Tabela } from './importar'

/** Lê .xlsx, .xls e .csv (SheetJS). Usa a primeira aba com dados; a 1ª linha é o cabeçalho. */
export function lerPlanilha(dados: ArrayBuffer, nome = ''): Tabela {
  const wb = /\.csv$/i.test(nome) ? XLSX.read(new TextDecoder('utf-8').decode(dados), { type: 'string', raw: true, FS: detectarSeparador(dados) }) : XLSX.read(dados, { type: 'array', cellDates: false })
  for (const aba of wb.SheetNames) {
    const linhas = XLSX.utils.sheet_to_json<Array<string | number | null>>(wb.Sheets[aba], { header: 1, raw: true, defval: null, blankrows: false })
    const idx = linhas.findIndex((l) => l.filter((c) => c != null && String(c).trim() !== '').length >= 2)
    if (idx >= 0 && linhas.length > idx + 1) return { cabecalhos: linhas[idx].map((c) => String(c ?? '')), linhas: linhas.slice(idx + 1) }
  }
  return { cabecalhos: [], linhas: [] }
}

function detectarSeparador(dados: ArrayBuffer): string {
  const primeira = new TextDecoder('utf-8').decode(dados.slice(0, 2000)).split('\n')[0]
  return (primeira.match(/;/g)?.length ?? 0) > (primeira.match(/,/g)?.length ?? 0) ? ';' : ','
}

/** Lê .docx (mammoth): tabelas, ou texto livre com extração por expressões regulares. */
export async function lerWord(dados: ArrayBuffer): Promise<Tabela> {
  const mammoth = await import('mammoth')
  // no navegador o mammoth lê ArrayBuffer; no Node (testes), Buffer
  const B = (globalThis as { Buffer?: { from: (d: ArrayBuffer) => unknown } }).Buffer
  const entrada = (typeof window === 'undefined' && B ? { buffer: B.from(dados) } : { arrayBuffer: dados }) as { arrayBuffer: ArrayBuffer }
  const { value: html } = await mammoth.convertToHtml(entrada)
  const tabelas = tabelasDoHtml(html)
  if (tabelas.length) return tabelas.sort((a, b) => b.linhas.length - a.linhas.length)[0]
  const { value: texto } = await mammoth.extractRawText(entrada)
  return extrairDeTexto(texto)
}

export async function lerArquivo(arquivo: File): Promise<Tabela> {
  const dados = await arquivo.arrayBuffer()
  if (/\.docx$/i.test(arquivo.name)) return lerWord(dados)
  if (/\.(xlsx|xls|csv)$/i.test(arquivo.name)) return lerPlanilha(dados, arquivo.name)
  throw new Error('Formato não aceito. Use .xlsx, .xls, .csv ou .docx.')
}

export const COLUNAS_MODELO = ['Data', 'Valor pago', 'Prestador', 'CPF/CNPJ do prestador', 'Nº documento', 'Categoria', 'Descrição', 'Beneficiário', 'Competência', 'Valor solicitado', 'Valor reembolsado', 'Situação', 'Observações']

/** Linhas fictícias para o modelo de exemplo (nomes e CNPJs inventados). */
export function linhasFicticias(n = 20, ano = 2026): Array<Array<string | number>> {
  const base: Array<[string, string, string, string]> = [
    ['Drogaria Exemplo', 'Medicamentos', 'Remédio de uso contínuo', 'Titular'],
    ['Academia Modelo Fit', 'Atividade física', 'Mensalidade academia', 'Titular'],
    ['Laboratório Fictício', 'Exames', 'Hemograma', 'Titular'],
    ['Clínica Fisio Exemplo', 'Fisioterapia e reabilitação', 'Sessão de fisioterapia', 'Titular'],
    ['Operadora Imaginária', 'Plano de saúde/odontológico', 'Mensalidade plano de saúde', 'Titular'],
  ]
  return Array.from({ length: n }, (_, i) => {
    const [prest, cat, desc, benef] = base[i % base.length]
    const mes = (i % 9) + 4
    const dia = (i % 27) + 1
    const valor = 50 + i * 17.35
    return [`${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`, Math.round(valor * 100) / 100, prest, `00.000.000/0001-${String(10 + (i % base.length)).padStart(2, '0')}`, `NF-${1000 + i}`, cat, desc, benef, '', '', '', 'Lançada', '']
  })
}

/** Modelo de planilha (.xlsx) com as colunas certas e uma aba de instruções. */
export function gerarModelo(comExemplos = false): Blob {
  const wb = XLSX.utils.book_new()
  const dados = [COLUNAS_MODELO, ...(comExemplos ? linhasFicticias() : [])]
  const ws = XLSX.utils.aoa_to_sheet(dados)
  ws['!cols'] = COLUNAS_MODELO.map((c) => ({ wch: Math.max(14, c.length + 4) }))
  XLSX.utils.book_append_sheet(wb, ws, 'Despesas')
  const instr = XLSX.utils.aoa_to_sheet([
    ['Como preencher'],
    ['Data: DD/MM/AAAA. Valor: número (ex.: 150,00). Só Data e Valor são obrigatórios.'],
    ['Categoria: use um dos nomes abaixo, ou deixe em branco para o app sugerir pela descrição/prestador.'],
    ['Beneficiário: "Titular" ou o nome do dependente exatamente como cadastrado no app.'],
    ['Competência (opcional): AAAA-MM ou MM/AAAA. Se vazia, usa o mês da data.'],
    [],
    ['Categorias aceitas'],
    ...CATEGORIAS.map((c) => [c.nome]),
    [],
    ['Situações aceitas'],
    ...ORDEM_STATUS.map((s) => [STATUS[s].rotulo]),
    [],
    [AVISO_INDEPENDENTE],
  ])
  XLSX.utils.book_append_sheet(wb, instr, 'Instruções')
  return new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

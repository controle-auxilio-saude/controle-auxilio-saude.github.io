import { AVISO_INDEPENDENTE, NOME_APP } from '@/domain/avisos'

/** Estrutura neutra de relatório, convertida para xlsx, pdf, docx e csv. */
export type Celula = string | number | null
export interface Secao {
  titulo: string
  /** nome curto para a aba do Excel (máx. 31 caracteres) */
  aba?: string
  colunas: string[]
  /** índices das colunas com valores em reais */
  moeda?: number[]
  linhas: Celula[][]
  total?: Celula[]
}
export interface Relatorio {
  titulo: string
  subtitulo?: string[]
  secoes: Secao[]
  notas?: string[]
  grafico?: { titulo: string; itens: Array<{ nome: string; valor: number }> }
  arquivo: string
}

export const RODAPE_RELATORIO = `${NOME_APP} — ${AVISO_INDEPENDENTE}`

export function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export type Formato = 'xlsx' | 'pdf' | 'docx' | 'csv'

export async function gerarArquivo(r: Relatorio, formato: Formato): Promise<Blob> {
  switch (formato) {
    case 'xlsx':
      return (await import('./xlsx')).relatorioXlsx(r)
    case 'pdf':
      return (await import('./pdf')).relatorioPdf(r)
    case 'docx':
      return (await import('./docx')).relatorioDocx(r)
    case 'csv':
      return (await import('./csv')).relatorioCsv(r)
  }
}

export async function exportar(r: Relatorio, formato: Formato) {
  baixar(await gerarArquivo(r, formato), `${r.arquivo}.${formato}`)
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export function textoCelula(c: Celula, moeda: boolean): string {
  if (c == null) return ''
  if (typeof c === 'number') return moeda ? fmt.format(c).replace(/ /g, ' ') : String(c)
  return c
}

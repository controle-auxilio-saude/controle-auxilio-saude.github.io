import { CATEGORIAS, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { classificar } from '@/domain/classificacao'
import { competenciaDe, lerData } from '@/domain/datas'
import { erroCpfCnpj, formatarCpfCnpj } from '@/domain/documentos'
import { lerValor } from '@/domain/dinheiro'
import { novaDespesa } from '@/domain/fabrica'
import { ORDEM_STATUS, STATUS } from '@/domain/status'
import type { Dependente, Despesa, StatusDespesa } from '@/domain/tipos'
import { encontrarDuplicatas } from '@/domain/validacoes'

/** Tabela lida de um arquivo: cabeçalhos + linhas (texto ou número). */
export interface Tabela {
  cabecalhos: string[]
  linhas: Array<Array<string | number | null>>
}

export const CAMPOS = {
  data: { rotulo: 'Data da despesa', obrigatorio: true, sinonimos: ['data', 'dt', 'data da despesa', 'data do atendimento', 'data atendimento', 'data pagamento', 'dia'] },
  valor: { rotulo: 'Valor pago', obrigatorio: true, sinonimos: ['valor', 'valor pago', 'vlr', 'total', 'valor total', 'preco', 'quantia', 'r$'] },
  prestador: { rotulo: 'Prestador', obrigatorio: false, sinonimos: ['prestador', 'fornecedor', 'estabelecimento', 'empresa', 'profissional', 'clinica', 'emitente', 'nome do prestador', 'loja'] },
  prestador_doc: { rotulo: 'CPF/CNPJ do prestador', obrigatorio: false, sinonimos: ['cpf/cnpj', 'cnpj', 'cpf', 'cpf cnpj', 'cpf/cnpj do prestador', 'documento do prestador'] },
  numero_documento: { rotulo: 'Nº do documento', obrigatorio: false, sinonimos: ['nota', 'nf', 'nota fiscal', 'recibo', 'n documento', 'no documento', 'numero', 'numero do documento', 'n da nota', 'nº documento', 'nº'] },
  categoria: { rotulo: 'Categoria', obrigatorio: false, sinonimos: ['categoria', 'tipo', 'tipo de despesa', 'classificacao'] },
  descricao: { rotulo: 'Descrição', obrigatorio: false, sinonimos: ['descricao', 'historico', 'item', 'servico', 'produto', 'detalhe', 'especialidade'] },
  beneficiario: { rotulo: 'Beneficiário', obrigatorio: false, sinonimos: ['beneficiario', 'paciente', 'para quem', 'dependente', 'pessoa'] },
  competencia: { rotulo: 'Competência', obrigatorio: false, sinonimos: ['competencia', 'mes', 'mes/ano', 'mes referencia'] },
  valor_solicitado: { rotulo: 'Valor solicitado', obrigatorio: false, sinonimos: ['solicitado', 'valor solicitado'] },
  valor_reembolsado: { rotulo: 'Valor reembolsado', obrigatorio: false, sinonimos: ['reembolsado', 'valor reembolsado', 'ressarcido', 'valor ressarcido'] },
  status: { rotulo: 'Situação', obrigatorio: false, sinonimos: ['situacao', 'status', 'fase'] },
  observacoes: { rotulo: 'Observações', obrigatorio: false, sinonimos: ['observacoes', 'observacao', 'obs', 'notas'] },
} as const

export type Campo = keyof typeof CAMPOS
export type Mapeamento = Partial<Record<Campo, number>>

const norm = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[º°.:]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Detecta as colunas pelo nome do cabeçalho: igualdade primeiro, depois "contém". */
export function detectarMapeamento(cabecalhos: string[]): Mapeamento {
  const m: Mapeamento = {}
  const usados = new Set<number>()
  const hs = cabecalhos.map(norm)
  for (const fase of ['igual', 'contem'] as const) {
    for (const [campo, def] of Object.entries(CAMPOS) as Array<[Campo, (typeof CAMPOS)[Campo]]>) {
      if (m[campo] != null) continue
      const idx = hs.findIndex((h, i) => !usados.has(i) && def.sinonimos.some((s) => (fase === 'igual' ? h === norm(s) : norm(s).length > 3 && h.includes(norm(s)))))
      if (idx >= 0) {
        m[campo] = idx
        usados.add(idx)
      }
    }
  }
  return m
}

export interface LinhaImportada {
  linha: number
  despesa: Despesa
  confianca: 'alta' | 'media' | 'baixa'
  erros: string[]
  duplicata: boolean
}

function lerCategoria(texto: string): CategoriaId | null {
  const t = norm(texto)
  if (!t) return null
  const c = CATEGORIAS.find((x) => norm(x.nome) === t || x.id === t || norm(x.nome).startsWith(t))
  return c?.id ?? null
}

function lerStatus(texto: string): StatusDespesa {
  const t = norm(texto)
  if (!t) return 'lancado'
  return ORDEM_STATUS.find((s) => norm(STATUS[s].rotulo).startsWith(t) || s === t.replace(/ /g, '_') || t.startsWith(norm(STATUS[s].rotulo).split(' ')[0])) ?? 'lancado'
}

/** Converte as linhas mapeadas em despesas, classifica a categoria e aponta erros e duplicatas. */
export function montarDespesas(tabela: Tabela, mapa: Mapeamento, ctx: { userId: string; dependentes: Dependente[]; existentes: Despesa[] }): LinhaImportada[] {
  const val = (linha: Array<string | number | null>, c: Campo) => (mapa[c] != null ? linha[mapa[c]!] : null)
  const out: LinhaImportada[] = []
  tabela.linhas.forEach((linha, i) => {
    if (linha.every((c) => c == null || String(c).trim() === '')) return
    const erros: string[] = []
    const data = lerData(val(linha, 'data'))
    const valor = lerValor(val(linha, 'valor') as string | number | null)
    if (!data) erros.push('Data inválida')
    else if (data > new Date().toISOString().slice(0, 10)) erros.push('Data no futuro')
    if (valor == null || valor <= 0) erros.push('Valor inválido')

    const textoCat = String(val(linha, 'categoria') ?? '')
    const prestador = String(val(linha, 'prestador') ?? '').trim() || null
    const descricao = String(val(linha, 'descricao') ?? '').trim()
    let categoria = lerCategoria(textoCat)
    let subcategoria: string | null = categoria ? (subcategoriasDa(categoria)[0]?.id ?? null) : null
    let confianca: LinhaImportada['confianca'] = categoria ? 'alta' : 'baixa'
    const sug = classificar(descricao, prestador, textoCat)
    if (sug && (!categoria || sug.categoria === categoria)) {
      categoria = sug.categoria
      subcategoria = sug.subcategoria
      confianca = textoCat && lerCategoria(textoCat) ? 'alta' : sug.confianca
    }

    const nomeBenef = norm(val(linha, 'beneficiario'))
    const dep = nomeBenef && !['titular', 'eu', 'proprio'].includes(nomeBenef) ? ctx.dependentes.find((d) => norm(d.nome) === nomeBenef || norm(d.nome).startsWith(nomeBenef)) : undefined
    if (nomeBenef && !['titular', 'eu', 'proprio'].includes(nomeBenef) && !dep) erros.push(`Beneficiário "${val(linha, 'beneficiario')}" não cadastrado (será lançado como titular)`)

    // CPF/CNPJ do prestador que não existe não é aceito: a despesa entra sem o documento, com aviso
    const docLido = String(val(linha, 'prestador_doc') ?? '').trim()
    const errDoc = erroCpfCnpj(docLido)
    if (errDoc) erros.push(`${errDoc} (${docLido}) — a despesa entra sem o CPF/CNPJ`)
    const prestadorDoc = docLido && !errDoc ? formatarCpfCnpj(docLido) : null

    const compTexto = String(val(linha, 'competencia') ?? '')
    const compLida = compTexto.match(/^(\d{4})-(\d{2})/)?.[0] ?? (compTexto.match(/^(\d{1,2})\/(\d{4})$/) ? `${compTexto.split('/')[1]}-${compTexto.split('/')[0].padStart(2, '0')}` : null)

    const d = novaDespesa({
      user_id: ctx.userId,
      data_despesa: data ?? new Date().toISOString().slice(0, 10),
      competencia: compLida ?? competenciaDe(data ?? new Date().toISOString().slice(0, 10)),
      valor_pago: valor ?? 0,
      categoria: categoria ?? 'consultas',
      subcategoria,
      prestador_nome: prestador,
      prestador_doc: prestadorDoc,
      numero_documento: String(val(linha, 'numero_documento') ?? '').trim() || null,
      beneficiario_id: dep?.id ?? null,
      valor_solicitado: lerValor(val(linha, 'valor_solicitado') as string | number | null),
      valor_reembolsado: lerValor(val(linha, 'valor_reembolsado') as string | number | null),
      status: lerStatus(String(val(linha, 'status') ?? '')),
      observacoes: [descricao, String(val(linha, 'observacoes') ?? '').trim()].filter(Boolean).join(' — ') || null,
    })
    out.push({ linha: i + 2, despesa: d, confianca: categoria ? confianca : 'baixa', erros, duplicata: false })
  })
  // duplicatas: contra o que já existe e dentro do próprio arquivo
  out.forEach((l, i) => {
    const anteriores = out.slice(0, i).map((x) => x.despesa)
    l.duplicata = encontrarDuplicatas(l.despesa, [...ctx.existentes, ...anteriores]).length > 0
  })
  return out
}

// ---------------------------------------------------------------------------
// Texto livre (Word sem tabela): extrai data, valor em R$, CPF/CNPJ e nome do prestador
// ---------------------------------------------------------------------------
const RE_DATA = /\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b/
const RE_VALOR = /R\$\s*(-?[\d.]+,\d{2})/i
const RE_DOC = /\b(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}|\d{3}\.?\d{3}\.?\d{3}-?\d{2})\b/

export function extrairDeTexto(texto: string): Tabela {
  const linhas: Tabela['linhas'] = []
  for (const bruta of texto.split(/\n+/)) {
    const l = bruta.trim()
    const data = l.match(RE_DATA)?.[1]
    const valor = l.match(RE_VALOR)?.[1]
    if (!data || !valor) continue
    const doc = l.match(RE_DOC)?.[1] ?? null
    const nf = l.match(/\b(?:NF|nota|recibo)\s*(?:n[º°o.]*)?\s*(\d+)/i)?.[1] ?? null
    const resto = l
      .replace(RE_DATA, ' ')
      .replace(RE_VALOR, ' ')
      .replace(RE_DOC, ' ')
      .replace(/\b(?:NF|nota|recibo)\s*(?:n[º°o.]*)?\s*\d+/i, ' ')
      .replace(/\b(CPF|CNPJ)\b:?/gi, ' ')
      .replace(/[-–—|;:,]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    linhas.push([data, valor, resto || null, doc, nf])
  }
  return { cabecalhos: ['Data', 'Valor', 'Prestador', 'CPF/CNPJ', 'Nº documento'], linhas }
}

/** Extrai as tabelas do HTML gerado pelo mammoth (sem depender de DOM). */
export function tabelasDoHtml(html: string): Tabela[] {
  const tabelas: Tabela[] = []
  for (const t of html.match(/<table[\s\S]*?<\/table>/g) ?? []) {
    const linhas = (t.match(/<tr[\s\S]*?<\/tr>/g) ?? []).map((tr) =>
      (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/g) ?? []).map((td) =>
        td
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&nbsp;|&#160;/g, ' ')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
    )
    if (linhas.length >= 2) tabelas.push({ cabecalhos: linhas[0], linhas: linhas.slice(1) })
  }
  return tabelas
}

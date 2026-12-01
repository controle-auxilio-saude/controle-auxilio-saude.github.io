/**
 * Divide os documentos de docs/fontes/ em trechos citáveis (artigo, pergunta do FAQ, linha da
 * Matriz, seção dos guias, itens do Parecer). Usado no build para gerar o índice de busca.
 */
export interface Trecho {
  id: string
  doc: string
  secao: string
  texto: string
  ordem: number
}

const limpar = (s: string) => s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()

function semCabecalhoFonte(md: string): string {
  return md
    .split('\n')
    .filter((l) => !/^# (FONTE|ATENÇÃO|Onde há|Use só)/.test(l.trim()))
    .join('\n')
}

// ---------------------------------------------------------------------------
// IN 334/2026 — por artigo; nos §§ duplicados fica só a redação dada pela IN 345
// ---------------------------------------------------------------------------
export function trechosIN(md: string, doc: string): Trecho[] {
  const texto = semCabecalhoFonte(md)
  const partes = texto.split(/\n(?=[ \t]*Art\.\s*\d+)/)
  const trechos: Trecho[] = []
  const preambulo = partes.shift() ?? ''
  trechos.push({ id: `${doc}#preambulo`, doc, secao: 'Preâmbulo', texto: limpar(preambulo.replace(/\s+/g, ' ')), ordem: 0 })

  let capitulo = ''
  for (const p of partes) {
    const num = p.match(/Art\.\s*(\d+)/)?.[1] ?? '?'
    // capítulo vem no fim do bloco anterior; registra o do próprio bloco para o próximo
    let corpo = p
    const cap = corpo.match(/CAPÍTULO [IVX]+\s*\n\s*([^\n]+)/)
    corpo = corpo.replace(/\s*CAPÍTULO [IVX]+\s*\n\s*[^\n]+\s*$/, '')
    corpo = removerParagrafosSubstituidos(corpo)
    trechos.push({ id: `${doc}#art-${num}`, doc, secao: `Art. ${num}${Number(num) < 10 ? 'º' : ''}${capitulo ? ` (${capitulo})` : ''}`, texto: limpar(corpo.replace(/\s*\n\s*/g, ' ').replace(/ (?=(§ \d+º [A-ZÁÉÍÓÚ]|[IVX]+ - |[a-f]\) |\d\. |Parágrafo único\.))/g, '\n')), ordem: Number(num) })
    if (cap) capitulo = cap[1].trim().toLowerCase()
  }
  return trechos
}

/** Remove o parágrafo original quando existe outro com o mesmo rótulo "(Redação dada pela ... 345 ...)". */
export function removerParagrafosSubstituidos(artigo: string): string {
  const blocos = artigo.split(/(?=\n\s*(?:§\s*\d+º|Parágrafo único\.))/)
  const rotulo = (b: string) => b.trim().match(/^(§\s*\d+º|Parágrafo único)/)?.[1]?.replace(/\s+/g, ' ') ?? null
  const comRedacao = new Set(blocos.filter((b) => /Redação dada pela Instrução\s+Normativa DG\/PF nº 345/.test(b.replace(/\s+/g, ' '))).map(rotulo))
  return blocos.filter((b) => {
    const r = rotulo(b)
    if (!r || !comRedacao.has(r)) return true
    return /Redação dada pela Instrução\s+Normativa DG\/PF nº 345/.test(b.replace(/\s+/g, ' '))
  }).join('')
}

// ---------------------------------------------------------------------------
// FAQ — uma pergunta por trecho
// ---------------------------------------------------------------------------
export function trechosFAQ(md: string, doc: string): Trecho[] {
  // Cada pergunta termina com "?" e é seguida por "• Resposta:". Usa a resposta como âncora.
  const texto = semCabecalhoFonte(md).replace(/[\r\f]/g, '')
  const partes = texto.split(/\n(?=[ \t]*•\s+Resposta:)/)
  const trechos: Trecho[] = []
  let pergunta = ''
  partes.forEach((parte, i) => {
    // o fim de cada parte traz a próxima pergunta (linhas na coluna 0 terminando em "?")
    const linhas = parte.split('\n')
    let k = linhas.length
    while (k > 0 && (!linhas[k - 1].trim() || /^\S/.test(linhas[k - 1]))) k--
    const proxima = linhas.slice(k).map((l) => l.trim()).filter((l) => l && !/^[A-ZÁÉÍÓÚÇÃÕÂÊ ,:-]+$/.test(l)).join(' ')
    const corpo = linhas.slice(0, k).join('\n')
    if (i > 0 && pergunta) {
      trechos.push({ id: `${doc}#q${trechos.length + 1}`, doc, secao: pergunta, texto: limpar(`${pergunta}\n${corpo.replace(/^\s*•\s*$/gm, '').replace(/\n\s+/g, ' ').replace(/ •\s+/g, '\n')}`), ordem: trechos.length + 1 })
    }
    pergunta = proxima
  })
  return trechos
}

// ---------------------------------------------------------------------------
// Matriz — legenda, uma linha da tabela por trecho e as divergências
// ---------------------------------------------------------------------------
export function trechosMatriz(md: string, doc: string): Trecho[] {
  const trechos: Trecho[] = []
  const legenda = md.split('## Legenda')[1]?.split('## Tabela')[0] ?? ''
  trechos.push({ id: `${doc}#legenda`, doc, secao: 'Legenda (P1, P2, E1, E2)', texto: limpar(legenda.replace(/\*\*/g, '').replace(/\(texto literal da matriz\)/, '')), ordem: 0 })
  const intro = md.split('## Legenda')[0].split('\n').filter((l) => l.startsWith('>')).map((l) => l.slice(1).trim()).join(' ')
  trechos.push({ id: `${doc}#apresentacao`, doc, secao: 'Natureza da Matriz', texto: limpar(intro.replace(/\*\*/g, '')), ordem: 0 })
  const tabela = md.split('## Tabela')[1]?.split('\n## ')[0] ?? ''
  const linhas = tabela.split('\n').filter((l) => l.startsWith('|')).slice(2)
  linhas.forEach((l, i) => {
    const [despesa, docDespesa, pagamento, tecnico, condicoes] = l.slice(1, -1).split('|').map((c) => c.trim())
    trechos.push({
      id: `${doc}#linha-${i + 1}`,
      doc,
      secao: despesa,
      texto: `${despesa}\nDocumento da despesa: ${docDespesa}\nComprovante de pagamento: ${pagamento}\nDocumento técnico: ${tecnico}\nCondições específicas de admissibilidade: ${condicoes || '(a matriz não informa)'}`,
      ordem: i + 1,
    })
  })
  const div = md.split('## Divergências')[1]
  if (div) trechos.push({ id: `${doc}#divergencias`, doc, secao: 'Divergências entre fontes', texto: limpar(div.replace(/^[^\n]*\n/, '').replace(/\*\*/g, '')), ordem: 999 })
  return trechos
}

// ---------------------------------------------------------------------------
// Demais documentos — por título de seção numerada ou blocos de parágrafos
// ---------------------------------------------------------------------------
export function trechosPorSecao(md: string, doc: string, cabecalho: RegExp, maxChars = 1400): Trecho[] {
  const linhas = semCabecalhoFonte(md).replace(/[\r\f]/g, '').split('\n')
  const trechos: Trecho[] = []
  let secao = 'Início'
  let buf: string[] = []
  const fechar = () => {
    const texto = limpar(buf.join('\n').replace(/\n\s+/g, '\n'))
    if (texto.length > 20) {
      // seções longas viram vários trechos
      const blocos = texto.length > maxChars ? dividir(texto, maxChars) : [texto]
      blocos.forEach((b, i) => trechos.push({ id: `${doc}#s${trechos.length + 1}`, doc, secao: blocos.length > 1 ? `${secao} (parte ${i + 1})` : secao, texto: b, ordem: trechos.length + 1 }))
    }
    buf = []
  }
  for (const l of linhas) {
    const t = l.trim()
    if (cabecalho.test(t)) {
      fechar()
      secao = t.replace(/^[^\p{L}\d]+/u, '').slice(0, 90)
    }
    buf.push(l)
  }
  fechar()
  return trechos
}

function dividir(texto: string, max: number): string[] {
  const paragrafos = texto.split(/\n(?=\s*\d+\.\s)|\n\n/)
  const out: string[] = []
  let atual = ''
  for (const p of paragrafos) {
    if ((atual + '\n' + p).length > max && atual) {
      out.push(atual.trim())
      atual = p
    } else atual = atual ? `${atual}\n${p}` : p
  }
  if (atual.trim()) out.push(atual.trim())
  return out
}

export const CABECALHOS: Record<string, RegExp> = {
  'guia-ilustrado-reembolso': /^(\S+\s+)?(\d{1,2}\.\s+[A-ZÁÉÍÓÚÇ]|📲|📄 REGRAS)/u,
  'guia-glosa-justificativa': /^(\d\.\s+(Para|Parte|Resumo|Cuidados)|Passo \d+|Antes de começar|Decisão após)/,
  'comunicado-fases-reembolso': /^(Prezados|Situação apresentada|Orientação para|Em caso de dúvidas)/,
  'parecer-988-2026-conjur-texto-integral': /^(EMENTA|I – RELATÓRIO|II – ANÁLISE|III – CONCLUSÃO)/,
  'resumo-lei-fonte-secundaria': /^(Lei do Auxílio|Pontos principais|Regulamentação interna|Sobre a publicação|Resumo:|Valor do Benefício|Quem tem direito|Dependentes cobertos|Despesas Elegíveis|Documentos Necessários|Como Funciona|Status atual|Regras Importantes|Recomendação Prática)/,
  'boletos-pf-saude': /^(Como encontrar seus boletos antigos$)/,
}

export function trechosDoDocumento(doc: string, md: string): Trecho[] {
  if (doc === 'in-334-2026-texto-integral') return trechosIN(md, doc)
  if (doc === 'faq-oficial') return trechosFAQ(md, doc)
  if (doc === 'matriz-comprovacao-documental') return trechosMatriz(md, doc)
  return trechosPorSecao(md, doc, CABECALHOS[doc] ?? /^#{1,3}\s/, doc === 'parecer-988-2026-conjur-texto-integral' ? 1800 : 1400)
}

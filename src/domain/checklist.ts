import {
  LEGENDA_MATRIZ,
  REF_MATRIZ,
  codigosCondicao,
  divergenciasDa,
  documentoTecnicoExigido,
  getSubcategoria,
  type Subcategoria,
} from './categorias'

export type TipoPrestador = 'PF' | 'PJ'

export interface ItemChecklist {
  id: string
  texto: string
  /** 'exigido' = consta da matriz; 'recomendado' = cautela por divergência entre fontes; 'info' = orientação. */
  nivel: 'exigido' | 'recomendado' | 'info'
  fonte: string
}

export interface OpcoesChecklist {
  prestador?: TipoPrestador
  exterior?: boolean
}

/**
 * Monta o checklist de documentos de uma subcategoria a partir da Matriz de Comprovação
 * Documental, das legendas P1/P2/E1/E2 e das divergências que a própria matriz aponta.
 */
export function montarChecklist(subcategoriaId: string, opcoes: OpcoesChecklist = {}): ItemChecklist[] {
  const s = getSubcategoria(subcategoriaId)
  const itens: ItemChecklist[] = []

  // Matriz — coluna "Documento da despesa"
  itens.push({ id: 'doc-despesa', texto: `Documento da despesa: ${s.documentoDespesa}`, nivel: 'exigido', fonte: `${REF_MATRIZ} — ${s.despesa}` })

  // Matriz — legenda P1 / P2
  itens.push(...itensPagamento(s))

  // Matriz — coluna "Documento técnico"
  if (documentoTecnicoExigido(s)) {
    itens.push({ id: 'doc-tecnico', texto: `Documento técnico: ${s.documentoTecnico}`, nivel: 'exigido', fonte: `${REF_MATRIZ} — ${s.despesa}` })
  }

  // Matriz — coluna "Condições específicas de admissibilidade"
  itens.push(...itensCondicoes(s, opcoes.prestador))

  // IN 334/2026, art. 7º, parágrafo único + Matriz — linha "Despesa com saúde realizada no exterior"
  if (opcoes.exterior && s.id !== 'exterior') {
    const ext = getSubcategoria('exterior')
    itens.push(
      { id: 'ext-doc', texto: `Exterior: ${ext.documentoDespesa}`, nivel: 'exigido', fonte: `${REF_MATRIZ} — ${ext.despesa}` },
      { id: 'ext-cond', texto: `Exterior: ${ext.condicoes}`, nivel: 'exigido', fonte: `${REF_MATRIZ} — ${ext.despesa}` },
    )
    for (const d of divergenciasDa('exterior')) {
      itens.push({ id: `div-${d.id}`, texto: `${d.titulo}: ${d.texto}`, nivel: 'recomendado', fonte: d.fontes.join('; ') })
    }
  }

  // Divergências entre fontes apontadas pela matriz
  for (const d of divergenciasDa(s.id)) {
    itens.push({ id: `div-${d.id}`, texto: `${d.titulo}: ${d.texto}`, nivel: 'recomendado', fonte: d.fontes.join('; ') })
  }

  return itens
}

function itensPagamento(s: Subcategoria): ItemChecklist[] {
  const fonte = `${REF_MATRIZ} — Legenda`
  switch (s.comprovantePagamento) {
    case 'P1':
      return [{ id: 'pag-p1', texto: `Comprovante de pagamento (P1): ${LEGENDA_MATRIZ.P1}`, nivel: 'exigido', fonte }]
    case 'P2':
      return [{ id: 'pag-p2', texto: `Comprovante de pagamento (P2): ${LEGENDA_MATRIZ.P2}`, nivel: 'exigido', fonte }]
    case 'P1 e P2':
      return [
        { id: 'pag-p1', texto: `Comprovante de pagamento (P1): ${LEGENDA_MATRIZ.P1}`, nivel: 'exigido', fonte },
        { id: 'pag-p2', texto: `Comprovante de pagamento (P2): ${LEGENDA_MATRIZ.P2}`, nivel: 'exigido', fonte },
      ]
  }
}

function itensCondicoes(s: Subcategoria, prestador?: TipoPrestador): ItemChecklist[] {
  const fonteLeg = `${REF_MATRIZ} — Legenda`
  const codigos = codigosCondicao(s)
  const itens: ItemChecklist[] = []

  if (codigos.length > 0) {
    // E1 (PJ) / E2 (PF): mostra só o que se aplica quando o tipo de prestador é conhecido
    const aplicaveis = prestador === 'PJ' ? codigos.filter((c) => c === 'E1') : prestador === 'PF' ? codigos.filter((c) => c === 'E2') : codigos
    for (const c of aplicaveis) {
      itens.push({ id: `cond-${c.toLowerCase()}`, texto: `${c}: ${LEGENDA_MATRIZ[c]}`, nivel: c === 'E2' ? 'exigido' : 'info', fonte: fonteLeg })
    }
    // Wellhub/TotalPass só cita E1: se o prestador for PF, avisa que a matriz não prevê o caso
    if (prestador && aplicaveis.length === 0) {
      itens.push({ id: 'cond-nao-prevista', texto: `A matriz prevê para esta despesa apenas ${codigos.join(' ou ')}; o tipo de prestador informado não está previsto nessa linha.`, nivel: 'info', fonte: `${REF_MATRIZ} — ${s.despesa}` })
    }
  }

  const textoLivre = s.condicoes.replace(/;?\s*aplica-se E1 ou E2$/, '').trim()
  if (textoLivre && !/^E[12]( ou E[12])?$/.test(textoLivre)) {
    itens.push({ id: 'cond-especifica', texto: `Condição de admissibilidade: ${textoLivre}`, nivel: 'exigido', fonte: `${REF_MATRIZ} — ${s.despesa}` })
  }
  return itens
}

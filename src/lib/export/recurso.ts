import { jsPDF } from 'jspdf'
import { AVISO_INDEPENDENTE } from '@/domain/avisos'
import { formatarData } from '@/domain/datas'
import { formatarBRL } from '@/domain/dinheiro'
import type { Despesa } from '@/domain/tipos'

export interface DadosRecurso {
  beneficiario: string
  tipo: string
  justificativa: string
  documentos: string
  pedido: string
  local: string
  solicitante: string
}

/**
 * Justificativa/recurso de glosa em PDF, na estrutura do "Guia: como conferir o motivo da glosa
 * e enviar a justificativa" (Passo 4): título, identificação, valores, motivo, justificativa,
 * documentos anexos, pedido e fechamento. Para anexar em "Regularizar situação" (limite de 2 MB).
 */
export function gerarRecursoPdf(d: Despesa, r: DadosRecurso): Blob {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const larg = pdf.internal.pageSize.getWidth() - 40
  let y = 22
  const bloco = (texto: string, tam = 11, negrito = false, espaco = 5) => {
    pdf.setFont('helvetica', negrito ? 'bold' : 'normal').setFontSize(tam)
    const linhas = pdf.splitTextToSize(texto, larg) as string[]
    pdf.text(linhas, 20, y)
    y += linhas.length * tam * 0.42 + espaco
  }
  bloco('JUSTIFICATIVA – RECURSO DE GLOSA DE REEMBOLSO', 14, true, 8)
  bloco(`Beneficiário: ${r.beneficiario}`, 11, false, 1)
  bloco(`Nº do reembolso: ${d.numero_reembolso || '—'} | Protocolo: ${d.protocolo || '—'}`, 11, false, 1)
  bloco(`Data da solicitação: ${formatarData(d.data_solicitacao) || '—'} | Tipo: ${r.tipo}`, 11, false, 6)
  bloco(`Valor solicitado: ${formatarBRL(d.valor_solicitado)} | Valor aprovado: ${formatarBRL(d.valor_reembolsado)} | Valor glosado: ${formatarBRL(d.valor_glosado)}`, 11, false, 6)
  bloco(`Motivo da glosa (campo Complemento): ${d.motivo_glosa || '—'}`, 11, false, 6)
  bloco(`Justificativa: ${r.justificativa}`, 11, false, 6)
  if (r.documentos.trim()) bloco(`Documentos anexos: ${r.documentos}`, 11, false, 6)
  bloco(r.pedido, 11, true, 10)
  bloco(`${r.local}, ${new Date().toLocaleDateString('pt-BR')}.`, 11, false, 8)
  bloco(r.solicitante, 11, false, 2)
  pdf.setFont('helvetica', 'normal').setFontSize(7).setTextColor(110)
  pdf.text(pdf.splitTextToSize(`Documento gerado no Controle de Despesas do Auxílio Saúde. ${AVISO_INDEPENDENTE}`, larg) as string[], 20, 285)
  return pdf.output('blob')
}

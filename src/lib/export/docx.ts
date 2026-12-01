import { AlignmentType, BorderStyle, Document, Footer, HeadingLevel, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { RODAPE_RELATORIO, textoCelula, type Relatorio } from './relatorio'

const celula = (texto: string, opcoes: { negrito?: boolean; direita?: boolean; fundo?: string } = {}) =>
  new TableCell({
    shading: opcoes.fundo ? { type: ShadingType.CLEAR, color: 'auto', fill: opcoes.fundo } : undefined,
    children: [new Paragraph({ alignment: opcoes.direita ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: texto, bold: opcoes.negrito, size: 18, color: opcoes.fundo === '0F766E' ? 'FFFFFF' : undefined })] })],
  })

/** Word (.docx) com as mesmas seções do PDF e o aviso de app independente no rodapé. */
export async function relatorioDocx(r: Relatorio): Promise<Blob> {
  const filhos: Array<Paragraph | Table> = [new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(r.titulo)] }), ...(r.subtitulo ?? []).map((s) => new Paragraph({ children: [new TextRun({ text: s, size: 18, color: '555555' })] }))]

  if (r.grafico?.itens.length) {
    const max = Math.max(...r.grafico.itens.map((i) => i.valor), 1)
    filhos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(r.grafico.titulo)] }))
    filhos.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: r.grafico.itens.slice(0, 15).map(
          (it) =>
            new TableRow({
              children: [celula(it.nome), celula('█'.repeat(Math.max(1, Math.round((30 * it.valor) / max)))), celula(textoCelula(it.valor, true), { direita: true })],
            }),
        ),
      }),
    )
  }

  for (const s of r.secoes) {
    const moeda = new Set(s.moeda ?? [])
    filhos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240 }, children: [new TextRun(s.titulo)] }))
    const linhas = [
      new TableRow({ tableHeader: true, children: s.colunas.map((c) => celula(c, { negrito: true, fundo: '0F766E' })) }),
      ...s.linhas.map((l) => new TableRow({ children: l.map((c, i) => celula(textoCelula(c, moeda.has(i)), { direita: moeda.has(i) })) })),
    ]
    if (s.total) linhas.push(new TableRow({ children: s.total.map((c, i) => celula(textoCelula(c, moeda.has(i)), { negrito: true, direita: moeda.has(i), fundo: 'E2E8F0' })) }))
    filhos.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' } }, rows: linhas }))
  }
  for (const n of r.notas ?? []) filhos.push(new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: n, size: 16, color: '444444' })] }))
  // aviso também no corpo (alguns leitores ignoram o rodapé)
  filhos.push(new Paragraph({ spacing: { before: 240 }, children: [new TextRun({ text: RODAPE_RELATORIO, size: 16, italics: true, color: '666666' })] }))

  const doc = new Document({
    creator: 'Controle de Despesas do Auxílio Saúde',
    title: r.titulo,
    styles: { default: { document: { run: { font: 'Inter' } } } },
    sections: [{ footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun({ text: RODAPE_RELATORIO, size: 14, color: '666666' })] })] }) }, children: filhos }],
  })
  return Packer.toBlob(doc)
}

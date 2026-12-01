import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { RODAPE_RELATORIO, textoCelula, type Relatorio } from './relatorio'

const VERDE: [number, number, number] = [15, 118, 110]

/** PDF A4 com tabelas, gráfico de barras simples e o aviso de app independente em todas as páginas. */
export function relatorioPdf(r: Relatorio): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const larg = doc.internal.pageSize.getWidth()
  let y = 16
  doc.setFont('helvetica', 'bold').setFontSize(15).text(r.titulo, 14, y)
  y += 6
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(80)
  for (const s of r.subtitulo ?? []) {
    doc.text(s, 14, y)
    y += 4.5
  }
  doc.setTextColor(0)

  if (r.grafico && r.grafico.itens.length) {
    y += 3
    doc.setFont('helvetica', 'bold').setFontSize(11).text(r.grafico.titulo, 14, y)
    y += 4
    const max = Math.max(...r.grafico.itens.map((i) => i.valor), 1)
    doc.setFont('helvetica', 'normal').setFontSize(8)
    for (const it of r.grafico.itens.slice(0, 15)) {
      const w = ((larg - 110) * it.valor) / max
      doc.text(it.nome.slice(0, 34), 14, y + 3)
      doc.setFillColor(...VERDE).rect(70, y, Math.max(w, 0.5), 4, 'F')
      doc.text(textoCelula(it.valor, true), 72 + w, y + 3)
      y += 5.5
    }
  }

  for (const s of r.secoes) {
    y += 5
    if (y > 260) {
      doc.addPage()
      y = 16
    }
    doc.setFont('helvetica', 'bold').setFontSize(11).text(s.titulo, 14, y)
    const moeda = new Set(s.moeda ?? [])
    autoTable(doc, {
      startY: y + 2,
      head: [s.colunas],
      body: s.linhas.map((l) => l.map((c, i) => textoCelula(c, moeda.has(i)))),
      foot: s.total ? [s.total.map((c, i) => textoCelula(c, moeda.has(i)))] : undefined,
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: VERDE },
      footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: 'bold' },
      columnStyles: Object.fromEntries([...moeda].map((i) => [i, { halign: 'right' as const }])),
      margin: { bottom: 18 },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
  }

  if (r.notas?.length) {
    doc.setFontSize(8).setTextColor(60)
    for (const n of r.notas) {
      const partes = doc.splitTextToSize(n, larg - 28) as string[]
      if (y + partes.length * 3.5 > 280) {
        doc.addPage()
        y = 16
      }
      doc.text(partes, 14, y)
      y += partes.length * 3.5 + 1.5
    }
    doc.setTextColor(0)
  }

  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFontSize(7).setTextColor(100)
    doc.text(doc.splitTextToSize(RODAPE_RELATORIO, larg - 40) as string[], 14, 287)
    doc.text(`${p}/${paginas}`, larg - 14, 287, { align: 'right' })
  }
  return doc.output('blob')
}

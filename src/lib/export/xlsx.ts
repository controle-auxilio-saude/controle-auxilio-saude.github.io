import * as XLSX from 'xlsx'
import { RODAPE_RELATORIO, type Relatorio } from './relatorio'

/** Excel: uma aba por seção; valores em reais como número com formato R$. */
export function relatorioXlsx(r: Relatorio): Blob {
  const wb = XLSX.utils.book_new()
  const usadas = new Set<string>()
  for (const s of r.secoes) {
    const aoa: (string | number | null)[][] = [[r.titulo], ...(r.subtitulo ?? []).map((x) => [x]), [s.titulo], [], s.colunas, ...s.linhas]
    if (s.total) aoa.push(s.total)
    aoa.push([], ...(r.notas ?? []).map((n) => [n]), [RODAPE_RELATORIO])
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    const inicio = 4 + (r.subtitulo?.length ?? 0)
    const fim = inicio + s.linhas.length + (s.total ? 1 : 0)
    for (let lin = inicio; lin <= fim; lin++) {
      for (const col of s.moeda ?? []) {
        const cel = ws[XLSX.utils.encode_cell({ r: lin, c: col })]
        if (cel && typeof cel.v === 'number') cel.z = '"R$" #,##0.00'
      }
    }
    ws['!cols'] = s.colunas.map((c, i) => ({ wch: Math.max(c.length + 2, ...s.linhas.slice(0, 200).map((l) => String(l[i] ?? '').length + 2), 10) }))
    let nome = (s.aba ?? s.titulo).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)
    for (let n = 2; usadas.has(nome); n++) nome = `${nome.slice(0, 28)} ${n}`
    usadas.add(nome)
    XLSX.utils.book_append_sheet(wb, ws, nome)
  }
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

import { RODAPE_RELATORIO, type Relatorio } from './relatorio'

const esc = (v: unknown) => {
  const s = v == null ? '' : typeof v === 'number' ? v.toFixed(2).replace('.', ',') : String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV no padrão brasileiro (separador ";", decimal ","), com BOM para abrir certo no Excel. */
export function relatorioCsv(r: Relatorio): Blob {
  const linhas: string[] = []
  for (const s of r.secoes) {
    if (r.secoes.length > 1) linhas.push(esc(s.titulo))
    linhas.push(s.colunas.map(esc).join(';'))
    for (const l of s.linhas) linhas.push(l.map(esc).join(';'))
    if (s.total) linhas.push(s.total.map(esc).join(';'))
    linhas.push('')
  }
  linhas.push(esc(RODAPE_RELATORIO))
  return new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

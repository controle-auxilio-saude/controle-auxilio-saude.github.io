/** Datas no formato ISO 'AAAA-MM-DD' e competências 'AAAA-MM', sem fuso horário. */

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'] as const
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const

export function hojeISO(agora: Date = new Date()): string {
  const y = agora.getFullYear()
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  const d = String(agora.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const competenciaDe = (dataISO: string): string => dataISO.slice(0, 7)
export const competencia = (ano: number, mes: number): string => `${ano}-${String(mes).padStart(2, '0')}`
export const anoDe = (comp: string): number => Number(comp.slice(0, 4))
export const mesDe = (comp: string): number => Number(comp.slice(5, 7))

export function ultimoDiaDoMes(ano: number, mes: number): string {
  const d = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  return `${competencia(ano, mes)}-${String(d).padStart(2, '0')}`
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function nomeCompetencia(comp: string): string {
  return `${MESES[mesDe(comp) - 1]}/${anoDe(comp)}`
}

/** Lê 'DD/MM/AAAA', 'DD/MM/AA', 'AAAA-MM-DD' ou número serial do Excel. */
export function lerData(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date && !isNaN(v.getTime())) return hojeISO(v)
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000)
    return d.toISOString().slice(0, 10)
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return valida(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (m) {
    let y = +m[3]
    if (y < 100) y += 2000
    return valida(y, +m[2], +m[1])
  }
  return null
}

function valida(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return dt.toISOString().slice(0, 10)
}

/** Idade completa em anos na data de referência. */
export function idadeEm(nascimentoISO: string, referenciaISO: string): number {
  const [ny, nm, nd] = nascimentoISO.split('-').map(Number)
  const [ry, rm, rd] = referenciaISO.split('-').map(Number)
  let idade = ry - ny
  if (rm < nm || (rm === nm && rd < nd)) idade--
  return idade
}

/** Diferença em meses completos entre duas datas ISO (b - a). */
export function mesesEntre(aISO: string, bISO: string): number {
  const [ay, am, ad] = aISO.split('-').map(Number)
  const [by, bm, bd] = bISO.split('-').map(Number)
  let meses = (by - ay) * 12 + (bm - am)
  if (bd < ad) meses--
  return meses
}

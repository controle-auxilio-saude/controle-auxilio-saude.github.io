/** Operações com valores em reais, feitas em centavos para evitar erro de ponto flutuante. */

export const centavos = (v: number | null | undefined): number => Math.round((v ?? 0) * 100)
export const reais = (c: number): number => c / 100

export function somar(valores: Array<number | null | undefined>): number {
  return reais(valores.reduce<number>((acc, v) => acc + centavos(v), 0))
}

export function subtrair(a: number, b: number): number {
  return reais(centavos(a) - centavos(b))
}

export function menor(a: number, b: number): number {
  return centavos(a) <= centavos(b) ? a : b
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatarBRL = (v: number | null | undefined): string => fmt.format(v ?? 0).replace(/ /g, ' ')

/** Converte "1.234,56", "R$ 1.234,56", "1234.56" ou "1234" em número. Retorna null se inválido. */
export function lerValor(texto: string | number | null | undefined): number | null {
  if (texto == null) return null
  if (typeof texto === 'number') return Number.isFinite(texto) ? Math.round(texto * 100) / 100 : null
  let t = texto.replace(/R\$|\s/g, '').trim()
  if (!t) return null
  const negativo = t.startsWith('-')
  t = t.replace(/^-/, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if ((t.match(/\./g) ?? []).length > 1) t = t.replace(/\./g, '')
  else if (/^\d{1,3}\.\d{3}$/.test(t)) t = t.replace('.', '') // "1.300" = mil e trezentos
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Math.round(parseFloat(t) * 100) / 100
  return negativo ? -n : n
}

export function percentual(parte: number, total: number): number {
  if (!total) return 0
  return Math.round((parte / total) * 1000) / 10
}

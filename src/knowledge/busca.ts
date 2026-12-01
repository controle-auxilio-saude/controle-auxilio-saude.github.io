import MiniSearch, { type Options, type SearchResult } from 'minisearch'
import type { Trecho } from './chunker'
import { fonte } from './fontes'

/** Peso da fonte no ranking: a IN vem antes do FAQ/Matriz, que vêm antes dos guias e do resumo. */
const FATOR_PESO = { 1: 1.6, 2: 1.25, 3: 1, 4: 0.6 } as const

/** Normalização em português: minúsculas, sem acento, sem palavras vazias, radical de 5 letras. */
const VAZIAS = new Set(
  'a o as os um uma uns umas de da do das dos em no na nos nas por para pra com sem sob sobre e ou que se ao aos à às é ser sao são foi era como qual quais quem quando onde ate até mais menos muito pelo pela pelos pelas seu sua seus suas meu minha meus minhas esse essa este esta isso isto ele ela eles elas eu voce você ja já nao não sim tem ter há ha cada entre tambem também so só pode podem posso devo deve sera será'
    .split(' ')
    .map((p) => p.normalize('NFD').replace(/[̀-ͯ]/g, '')),
)

/** Termos genéricos do tema: não contam para decidir se a pergunta "consta" nas fontes. */
const GENERICOS = new Set(['reemb', 'ressa', 'auxil', 'saude', 'benef', 'despe', 'cobre', 'aceit', 'eleg', 'elegi', 'pagar', 'pago', 'paga', 'valor', 'reais', 'regra', 'norma', 'funci', 'preci', 'exige', 'exigi', 'fazer', 'pedir', 'pedid', 'solic', 'consi', 'inclu', 'lanca', 'titul', 'pf', 'polic', 'feder', 'como', 'docum'])

export function radical(t: string): string {
  return t.length > 5 ? t.slice(0, 5) : t
}

export function processarTermo(termo: string): string | null {
  const t = termo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  if (t.length < 2 || VAZIAS.has(t)) return null
  if (/^\d+$/.test(t) && t.length < 3) return null
  return radical(t)
}

export const OPCOES_MINISEARCH: Options<Trecho> = {
  idField: 'id',
  fields: ['secao', 'texto'],
  storeFields: ['doc', 'secao', 'texto', 'ordem'],
  processTerm: processarTermo,
  searchOptions: { boost: { secao: 2 }, prefix: true, fuzzy: 0.15, processTerm: processarTermo },
}

export function termosChave(pergunta: string): string[] {
  const termos = pergunta.split(/[^\p{L}\p{N}]+/u).map(processarTermo).filter((x): x is string => Boolean(x))
  return [...new Set(termos.filter((t) => !GENERICOS.has(t)))]
}

export type Resultado = SearchResult & Pick<Trecho, 'doc' | 'secao' | 'texto' | 'ordem'>

export interface Resposta {
  consta: boolean
  resultados: Resultado[]
  termos: string[]
}

/** Quantos termos-chave o trecho contém (comparando radicais). */
function cobertura(texto: string, termos: string[]): number {
  if (termos.length === 0) return 1
  const presentes = new Set(texto.split(/[^\p{L}\p{N}]+/u).map(processarTermo).filter(Boolean) as string[])
  return termos.filter((t) => [...presentes].some((p) => p === t || p.startsWith(t) || t.startsWith(p))).length / termos.length
}

/**
 * Busca com regra de "não consta": a resposta só é dada se algum dos trechos mais bem
 * colocados contiver pelo menos 2/3 dos termos-chave da pergunta. Caso contrário o app diz que
 * a informação não está nos documentos carregados e mostra os trechos só como relacionados.
 */
export function responder(indice: MiniSearch<Trecho>, pergunta: string, limite = 6, exigirCobertura = true): Resposta {
  const termos = termosChave(pergunta)
  const resultados = (indice.search(pergunta, { combineWith: 'OR' }) as Resultado[])
    .map((r) => ({ ...r, score: r.score * FATOR_PESO[fonte(r.doc).peso] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
  const minimo = termos.length <= 1 ? 1 : Math.ceil((termos.length * 2) / 3) / termos.length
  const fortes = resultados.filter((r) => cobertura(`${r.secao} ${r.texto}`, termos) >= minimo - 1e-9)
  const consta = !exigirCobertura || (resultados.length > 0 && fortes.length > 0)
  const ordenados = consta && exigirCobertura ? [...fortes, ...resultados.filter((r) => !fortes.includes(r))] : resultados
  return { consta, resultados: ordenados.slice(0, limite), termos }
}

export function carregarIndice(json: unknown): MiniSearch<Trecho> {
  return MiniSearch.loadJSON<Trecho>(JSON.stringify(json), OPCOES_MINISEARCH)
}

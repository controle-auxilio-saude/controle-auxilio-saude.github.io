import type MiniSearch from 'minisearch'
import { carregarIndice } from './busca'
import type { Trecho } from './chunker'

let cache: Promise<{ indice: MiniSearch<Trecho>; trechos: Trecho[]; gerado: string }> | null = null

/** Carrega (uma vez) o índice gerado no build a partir de docs/fontes/. */
export function obterIndice() {
  cache ??= import('./indice.json').then((m) => {
    const j = m.default as unknown as { indice: unknown; trechos: Trecho[]; gerado: string }
    return { indice: carregarIndice(j.indice), trechos: j.trechos, gerado: j.gerado }
  })
  return cache
}

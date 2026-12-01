/**
 * Gera o índice de busca das normas a partir de docs/fontes/*.md.
 * Rodado automaticamente antes de dev, build e test (npm run indice).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import MiniSearch from 'minisearch'
import { trechosDoDocumento, type Trecho } from '../src/knowledge/chunker'
import { OPCOES_MINISEARCH } from '../src/knowledge/busca'

const pasta = 'docs/fontes'
const trechos: Trecho[] = []
for (const arq of readdirSync(pasta).filter((f) => f.endsWith('.md')).sort()) {
  const doc = arq.replace(/\.md$/, '')
  trechos.push(...trechosDoDocumento(doc, readFileSync(`${pasta}/${arq}`, 'utf8')))
}
const indice = new MiniSearch<Trecho>(OPCOES_MINISEARCH)
indice.addAll(trechos)
writeFileSync('src/knowledge/indice.json', JSON.stringify({ gerado: new Date().toISOString(), trechos, indice }))
console.log(`Índice das normas: ${trechos.length} trechos de ${new Set(trechos.map((t) => t.doc)).size} documentos.`)

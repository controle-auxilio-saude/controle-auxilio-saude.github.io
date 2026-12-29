import JSZip from 'jszip'
import { getCategoria } from '@/domain/categorias'
import type { Anexo, Dependente, Despesa } from '@/domain/tipos'

const limpar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 40) || 'sem-nome'

/** Nome no padrão AAAA-MM_beneficiario_categoria_prestador_valor.ext */
export function nomeAnexo(d: Despesa, a: Pick<Anexo, 'nome'>, beneficiario: string): string {
  const ext = (a.nome.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? 'pdf').toLowerCase()
  const valor = d.valor_pago.toFixed(2).replace('.', ',')
  return `${d.competencia}_${limpar(beneficiario)}_${limpar(getCategoria(d.categoria).nome)}_${limpar(d.prestador_nome ?? 'prestador')}_${valor}.${ext}`
}

export async function pacoteComprovantes(
  despesas: Despesa[],
  anexos: Anexo[],
  deps: Dependente[],
  titular: string | ((d: Despesa) => string),
  obter: (anexoId: string) => Promise<Blob | null>,
): Promise<{ blob: Blob; incluidos: number; faltando: number }> {
  const zip = new JSZip()
  const usados = new Set<string>()
  let incluidos = 0
  let faltando = 0
  for (const d of despesas) {
    const benef = d.beneficiario_id ? (deps.find((x) => x.id === d.beneficiario_id)?.nome ?? 'dependente') : typeof titular === 'function' ? titular(d) : titular
    for (const a of anexos.filter((x) => x.despesa_id === d.id && !x.deleted)) {
      const arq = await obter(a.id)
      if (!arq) {
        faltando++
        continue
      }
      let nome = nomeAnexo(d, a, benef)
      for (let n = 2; usados.has(nome); n++) nome = nome.replace(/(\.\w+)$/, `_${n}$1`)
      usados.add(nome)
      zip.file(nome, arq)
      incluidos++
    }
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), incluidos, faltando }
}

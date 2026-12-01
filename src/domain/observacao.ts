import { formatarData } from './datas'
import { formatarBRL, somar } from './dinheiro'
import { getSubcategoria } from './categorias'
import type { Despesa } from './tipos'

/**
 * Gera o texto do campo "Observação" do portal, conforme o Guia Ilustrado
 * ("Regras de preenchimento: despesa única vs. despesas em lote" e exemplos de cada seção).
 * - Despesa única: detalhamento simples e claro do serviço.
 * - Lote (vários recibos do mesmo prestador): cada documento com número, data e valor.
 * - Exterior: moeda, valor original, câmbio da data e valor convertido (Guia, 9).
 */
export function gerarObservacao(despesas: Despesa[]): string {
  const ds = [...despesas].filter((d) => !d.deleted).sort((a, b) => a.data_despesa.localeCompare(b.data_despesa))
  if (ds.length === 0) return ''
  const descricao = descreverServico(ds[0])

  if (ds.length === 1) {
    const d = ds[0]
    const linhas = [`${descricao} realizada em ${formatarData(d.data_despesa)}`]
    if (d.exterior && d.moeda && d.valor_original != null && d.taxa_cambio != null) {
      linhas.push(`Despesa de ${d.moeda} ${d.valor_original.toFixed(2).replace('.', ',')} | Câmbio de ${formatarData(d.data_conversao ?? d.data_despesa)}: ${formatarBRL(d.taxa_cambio)} | Valor convertido: ${formatarBRL(d.valor_pago)}`)
    }
    return linhas.join('\n')
  }

  const datas = ds.map((d) => formatarData(d.data_despesa))
  const docs = ds.map((d) => `${rotuloDoc(d)} ${d.numero_documento || '00001'} (${formatarData(d.data_despesa)}, ${formatarBRL(d.valor_pago)})`)
  return [`${descricao} realizadas em ${juntar(datas)}`, docs.join(' '), `Total: ${formatarBRL(somar(ds.map((d) => d.valor_pago)))}`].join('\n')
}

function descreverServico(d: Despesa): string {
  if (!d.subcategoria) return 'Despesa com saúde'
  return getSubcategoria(d.subcategoria).despesa.replace(/\s*\(.*\)$/, '')
}

function rotuloDoc(d: Despesa): string {
  return /recibo/i.test(d.observacoes ?? '') ? 'Recibo nº' : 'NF'
}

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('')
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
}

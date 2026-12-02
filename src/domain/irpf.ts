import { CATEGORIAS, getCategoria, type CategoriaId } from './categorias'
import { anoDe } from './datas'
import { somar, subtrair } from './dinheiro'
import type { Configuracoes, Dependente, Despesa, Recebimento, Titular } from './tipos'
import { chavePrestador } from './validacoes'

/**
 * Tabela configurável de dedutibilidade e códigos do IRPF.
 *
 * As fontes carregadas (docs/fontes/) NÃO tratam de IRPF. Por isso nenhum código de pagamento
 * é fixado e toda categoria começa como "verificar" (D-013). O usuário preenche depois de
 * conferir no Programa IRPF e no Perguntas e Respostas da Receita Federal do ano-base.
 */
export const AVISO_IRPF = 'Conferir no Programa IRPF e no Perguntas e Respostas da Receita Federal do ano-base.'

export const AVISO_NATUREZA =
  'A IN 334 (art. 2º) define natureza indenizatória; a não incidência de IR consta só em fonte secundária. Confirme no informe de rendimentos da PF.'

export interface ItemIrpf {
  dedutibilidade: 'sim' | 'nao' | 'verificar'
  codigo: string
  observacao: string
}

/** Categorias citadas no pedido como de dedutibilidade duvidosa. */
const DUVIDOSAS: Partial<Record<CategoriaId, string>> = {
  medicamentos: 'Dedutibilidade duvidosa (ex.: medicamentos fora da conta hospitalar).',
  atividade_fisica: 'Dedutibilidade duvidosa (academia, atividade física).',
  oculos: 'Dedutibilidade duvidosa (óculos e lentes).',
}

export function tabelaIrpfPadrao(): Record<CategoriaId, ItemIrpf> {
  return Object.fromEntries(CATEGORIAS.map((c) => [c.id, { dedutibilidade: 'verificar', codigo: '', observacao: DUVIDOSAS[c.id] ?? '' }])) as Record<CategoriaId, ItemIrpf>
}

export function tabelaIrpf(config?: Pick<Configuracoes, 'irpf'> | null): Record<CategoriaId, ItemIrpf> {
  const base = tabelaIrpfPadrao()
  for (const [k, v] of Object.entries(config?.irpf ?? {})) {
    if (k in base) base[k as CategoriaId] = { ...base[k as CategoriaId], ...v } as ItemIrpf
  }
  return base
}

export interface LinhaPrestadorIR {
  prestador: string
  documento: string
  categorias: string[]
  dedutibilidade: string
  codigo: string
  pago: number
  reembolsado: number
  liquido: number
}

export interface BeneficiarioIR {
  id: string | null
  nome: string
  cpf: string
  tipo: string
  prestadores: LinhaPrestadorIR[]
  pago: number
  reembolsado: number
  liquido: number
}

export interface RelatorioIR {
  anoBase: number
  beneficiarios: BeneficiarioIR[]
  pago: number
  reembolsado: number
  liquido: number
  /** Total recebido no ano: soma dos Valores recebidos (pela data) ou, sem eles, dos reembolsados nas despesas. */
  totalAuxilioRecebido: number
}

/**
 * Relatório para a Declaração de IR: por beneficiário e por prestador, com valor pago,
 * reembolsado pelo auxílio e líquido (pago − reembolsado), que corresponde ao campo
 * "parcela não dedutível/valor reembolsado" da ficha Pagamentos Efetuados.
 * O ano é o da data da despesa (pagamento), e não o da competência.
 */
export function relatorioIR(
  despesas: Despesa[],
  anoBase: number,
  titular: { nome: string; cpf: string | null } & Partial<Titular>,
  dependentes: Dependente[],
  config?: Pick<Configuracoes, 'irpf'> | null,
  recebimentos: Recebimento[] = [],
): RelatorioIR {
  const tabela = tabelaIrpf(config)
  const doAno = despesas.filter((d) => !d.deleted && anoDe(d.data_despesa) === anoBase)
  const benefs: BeneficiarioIR[] = []

  const grupos = new Map<string | null, Despesa[]>()
  for (const d of doAno) grupos.set(d.beneficiario_id ?? null, [...(grupos.get(d.beneficiario_id ?? null) ?? []), d])

  const ordem: Array<string | null> = [null, ...dependentes.filter((x) => !x.deleted).map((x) => x.id)]
  for (const id of [...ordem, ...[...grupos.keys()].filter((k) => !ordem.includes(k))]) {
    const ds = grupos.get(id)
    if (!ds?.length) continue
    const dep = dependentes.find((x) => x.id === id)
    const porPrestador = new Map<string, Despesa[]>()
    for (const d of ds) {
      const k = chavePrestador(d) || '(sem prestador)'
      porPrestador.set(k, [...(porPrestador.get(k) ?? []), d])
    }
    const prestadores: LinhaPrestadorIR[] = [...porPrestador.values()].map((lista) => {
      const cats = [...new Set(lista.map((d) => d.categoria))]
      const pago = somar(lista.map((d) => d.valor_pago))
      const reembolsado = somar(lista.map((d) => d.valor_reembolsado))
      const deds = [...new Set(cats.map((c) => tabela[c].dedutibilidade))]
      const cods = [...new Set(cats.map((c) => tabela[c].codigo).filter(Boolean))]
      return {
        prestador: lista[0].prestador_nome || '(sem nome)',
        documento: lista[0].prestador_doc || '',
        categorias: cats.map((c) => getCategoria(c).nome),
        dedutibilidade: deds.length === 1 ? deds[0] : 'verificar',
        codigo: cods.join(', '),
        pago,
        reembolsado,
        liquido: subtrair(pago, reembolsado),
      }
    })
    prestadores.sort((a, b) => b.pago - a.pago)
    const pago = somar(prestadores.map((p) => p.pago))
    const reembolsado = somar(prestadores.map((p) => p.reembolsado))
    benefs.push({
      id,
      nome: dep ? dep.nome : titular.nome || 'Titular',
      cpf: (dep ? dep.cpf : titular.cpf) ?? '',
      tipo: dep ? 'Dependente' : 'Titular',
      prestadores,
      pago,
      reembolsado,
      liquido: subtrair(pago, reembolsado),
    })
  }

  const pago = somar(benefs.map((b) => b.pago))
  const reembolsado = somar(benefs.map((b) => b.reembolsado))
  // Total recebido: pelos "Valores recebidos" (data do recebimento) quando houver; senão, pelo reembolsado nas despesas
  const recebidosNoAno = recebimentos.filter((r) => !r.deleted && anoDe(r.data_recebimento) === anoBase)
  const totalAuxilioRecebido = recebidosNoAno.length
    ? somar(recebidosNoAno.map((r) => r.valor))
    : somar(despesas.filter((d) => !d.deleted && anoDe(d.competencia) === anoBase).map((d) => d.valor_reembolsado))
  return { anoBase, beneficiarios: benefs, pago, reembolsado, liquido: subtrair(pago, reembolsado), totalAuxilioRecebido }
}

import { getSubcategoria } from './categorias'
import { mesesEntre } from './datas'
import { centavos } from './dinheiro'
import type { Dependente, Despesa, Titular } from './tipos'

export interface Alerta {
  id: string
  nivel: 'erro' | 'aviso' | 'info'
  texto: string
  ref: string
}

export const soDigitos = (s: string | null | undefined): string => (s ?? '').replace(/\D/g, '')
const normalizar = (s: string | null | undefined): string =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Chave do prestador: CPF/CNPJ quando houver, senão o nome normalizado. */
export function chavePrestador(d: Pick<Despesa, 'prestador_doc' | 'prestador_nome'>): string {
  return soDigitos(d.prestador_doc) || normalizar(d.prestador_nome)
}

export interface Duplicata {
  despesa: Despesa
  tipo: 'mesmo_beneficiario' | 'titular_dependente'
}

/**
 * Duplicidade: mesmo prestador, mesmo nº de documento, mesmo valor e mesma data.
 * Se o beneficiário for outro (titular × dependente), é o caso do art. 8º, VI.
 */
export function encontrarDuplicatas(nova: Despesa, existentes: Despesa[]): Duplicata[] {
  const chave = chavePrestador(nova)
  const doc = normalizar(nova.numero_documento)
  return existentes
    .filter(
      (e) =>
        !e.deleted &&
        e.id !== nova.id &&
        e.data_despesa === nova.data_despesa &&
        centavos(e.valor_pago) === centavos(nova.valor_pago) &&
        chavePrestador(e) === chave &&
        normalizar(e.numero_documento) === doc,
    )
    .map((e) => ({ despesa: e, tipo: (e.beneficiario_id ?? null) === (nova.beneficiario_id ?? null) ? 'mesmo_beneficiario' : 'titular_dependente' }))
}

// IN 334/2026, art. 8º, I — termos que sugerem finalidade exclusivamente estética
const TERMOS_ESTETICA = ['estetic', 'botox', 'toxina botulinica', 'harmonizacao', 'preenchimento', 'clareamento', 'lipo', 'depilacao', 'peeling', 'bichectomia', 'spa ', 'massagem modeladora', 'lente de contato dental', 'faceta']
// IN 334/2026, art. 8º, II
const TERMOS_EXPERIMENTAL = ['experimental', 'nao reconhecid']
// FAQ, "Quais despesas não podem ser ressarcidas? Juros, multas e IOF entram?"
const TERMOS_FINANCEIROS = ['juros', 'multa', 'iof', 'frete', 'tarifa bancaria', 'taxa bancaria', 'diferenca cambial']
// Guia Ilustrado, 5. Lentes corretivas — "Óculos de sol sem grau"
const TERMOS_OCULOS_SOL = ['oculos de sol', 'sem grau']

export interface ContextoValidacao {
  titular?: Titular | null
  dependentes?: Dependente[]
  existentes?: Despesa[]
  dataInicial?: string | null
}

/** Avisos do formulário de despesa, cada um com a regra citada. Não bloqueiam o lançamento. */
export function validarDespesa(d: Despesa, ctx: ContextoValidacao = {}): Alerta[] {
  const alertas: Alerta[] = []
  const texto = normalizar([d.observacoes, d.prestador_nome, d.subcategoria].join(' ')) + ' '

  if (TERMOS_ESTETICA.some((t) => texto.includes(t))) {
    alertas.push({ id: 'estetica', nivel: 'aviso', texto: 'Parece despesa de finalidade estética. Tratamentos exclusivamente estéticos não são ressarcidos.', ref: 'IN 334/2026, art. 8º, I' })
  }
  if (TERMOS_EXPERIMENTAL.some((t) => texto.includes(t))) {
    alertas.push({ id: 'experimental', nivel: 'aviso', texto: 'Tratamentos experimentais, não reconhecidos pelos conselhos profissionais, não são ressarcidos.', ref: 'IN 334/2026, art. 8º, II' })
  }
  if (TERMOS_FINANCEIROS.some((t) => texto.includes(t))) {
    alertas.push({ id: 'financeiro', nivel: 'aviso', texto: 'Juros, multas, IOF, diferenças cambiais, fretes e taxas bancárias não são ressarcidos. Lance só o valor principal.', ref: 'FAQ — "Juros, multas e IOF entram?"' })
  }
  if (d.categoria === 'oculos' && TERMOS_OCULOS_SOL.some((t) => texto.includes(t))) {
    alertas.push({ id: 'oculos-sol', nivel: 'aviso', texto: 'Óculos de sol sem grau não são reembolsáveis.', ref: 'Guia Ilustrado — 5. Lentes corretivas' })
  }

  // IN 334/2026, art. 8º, V + FAQ: só a parte não coberta pelo plano
  const coberto = d.checklist?.valor_coberto_plano ?? 0
  if (coberto > 0) {
    alertas.push({ id: 'plano-cobriu', nivel: 'aviso', texto: 'O plano já cobriu parte desta despesa. Peça só o saldo que saiu do seu bolso.', ref: 'IN 334/2026, art. 8º, V; FAQ — "Mensalidades de planos de saúde, coparticipações e consultas particulares são reembolsáveis?"' })
    if (d.valor_solicitado != null && centavos(d.valor_solicitado) > centavos(d.valor_pago) - centavos(coberto)) {
      alertas.push({ id: 'solicitado-acima', nivel: 'erro', texto: 'O valor solicitado passa do valor pago menos o que o plano cobriu.', ref: 'IN 334/2026, art. 8º, V' })
    }
  }
  if (d.valor_solicitado != null && centavos(d.valor_solicitado) > centavos(d.valor_pago)) {
    alertas.push({ id: 'solicitado-maior', nivel: 'erro', texto: 'O valor solicitado não pode passar do valor efetivamente pago.', ref: 'IN 334/2026, art. 3º, parágrafo único' })
  }

  // Duplicidade — IN 334/2026, art. 8º, V e VI
  for (const dup of encontrarDuplicatas(d, ctx.existentes ?? [])) {
    alertas.push(
      dup.tipo === 'titular_dependente'
        ? { id: `dup-${dup.despesa.id}`, nivel: 'erro', texto: 'O mesmo gasto já foi lançado para outro beneficiário (titular × dependente). É vedado o ressarcimento em duplicidade.', ref: 'IN 334/2026, art. 8º, VI' }
        : { id: `dup-${dup.despesa.id}`, nivel: 'erro', texto: 'Despesa parecida já lançada (mesmo prestador, documento, valor e data).', ref: 'IN 334/2026, art. 8º, V (vedada a percepção em duplicidade)' },
    )
  }

  // FAQ (art. 21 da Portaria DGP/PF 3.255/2026): prestador = titular, cônjuge, dependente ou empresa deles
  const conflito = prestadorVinculado(d, ctx.titular ?? null, ctx.dependentes ?? [])
  if (conflito) {
    alertas.push({ id: 'prestador-vinculado', nivel: 'erro', texto: `O prestador parece ser ${conflito}. Serviços prestados pelo próprio titular, cônjuge, dependente ou empresa deles não são ressarcidos.`, ref: 'FAQ — "Posso pedir reembolso de Personal Trainer? E se o profissional for meu parente?" (art. 21 da Portaria DGP/PF 3.255/2026)' })
  }

  // Data anterior à data inicial configurada
  if (ctx.dataInicial && d.data_despesa < ctx.dataInicial) {
    alertas.push({ id: 'antes-data-inicial', nivel: 'aviso', texto: 'A data é anterior à data inicial configurada para as despesas elegíveis.', ref: 'Configurações — data inicial (padrão vindo de fonte secundária)' })
  }

  // Matriz: "Prescrição ... com até 12 meses"
  if (d.subcategoria) {
    const sub = getSubcategoria(d.subcategoria)
    const prescricao = d.checklist?.data_prescricao
    if (sub.validadePrescricaoMeses && prescricao && mesesEntre(prescricao, d.data_despesa) >= sub.validadePrescricaoMeses) {
      alertas.push({ id: 'prescricao-vencida', nivel: 'aviso', texto: `A prescrição tem mais de ${sub.validadePrescricaoMeses} meses na data da despesa.`, ref: `Matriz — ${sub.despesa}: ${sub.documentoTecnico}` })
    }
    // Guia Ilustrado, 5: armação só com as lentes, para o mesmo beneficiário
    if (sub.id === 'armacao') {
      const temLentes = (ctx.existentes ?? []).some((e) => !e.deleted && e.subcategoria === 'oculos-lentes' && e.data_despesa === d.data_despesa && (e.beneficiario_id ?? null) === (d.beneficiario_id ?? null))
      if (!temLentes) {
        alertas.push({ id: 'armacao-sem-lentes', nivel: 'aviso', texto: 'Armação só é reembolsável se comprada junto com as lentes corretivas, para o mesmo beneficiário. Lance também as lentes na mesma data.', ref: 'Guia Ilustrado — 5. Lentes corretivas' })
      }
    }
  }

  // IN 334/2026, art. 7º, parágrafo único + FAQ/Guia Ilustrado — exterior
  if (d.exterior) {
    alertas.push({ id: 'exterior-traducao', nivel: 'info', texto: 'Despesa no exterior: anexe o documento fiscal com tradução simples assinada pelo titular e o comprovante oficial de conversão do BCB da data da despesa.', ref: 'FAQ — "Despesas realizadas no exterior"; Guia Ilustrado — 9. Reembolso internacional' })
  }
  return alertas
}

function prestadorVinculado(d: Despesa, titular: Titular | null, dependentes: Dependente[]): string | null {
  const doc = soDigitos(d.prestador_doc)
  const nome = normalizar(d.prestador_nome)
  if (titular) {
    if (doc && doc === soDigitos(titular.cpf)) return 'o próprio titular'
    if (doc && titular.cnpjs_vinculados.some((c) => soDigitos(c) === doc)) return 'empresa do titular, do cônjuge ou de dependente'
  }
  for (const dep of dependentes.filter((x) => !x.deleted)) {
    const quem = dep.tipo === 'conjuge' ? 'o cônjuge/companheiro(a)' : 'um dependente'
    if (doc && doc === soDigitos(dep.cpf)) return quem
    if (nome && nome.length > 5 && nome === normalizar(dep.nome)) return quem
  }
  return null
}

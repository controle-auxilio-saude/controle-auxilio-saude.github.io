import { competenciaDe, hojeISO } from './datas'
import type { Despesa } from './tipos'

/** Cria uma despesa com valores padrão (útil no formulário, na importação e nos testes). */
export function novaDespesa(parcial: Partial<Despesa> & { user_id: string }): Despesa {
  const data = parcial.data_despesa ?? hojeISO()
  return {
    id: parcial.id ?? crypto.randomUUID(),
    beneficiario_id: null,
    data_despesa: data,
    competencia: parcial.competencia ?? competenciaDe(data),
    categoria: 'consultas',
    subcategoria: null,
    prestador_nome: null,
    prestador_doc: null,
    prestador_tipo: null,
    prestador_registro: null,
    numero_documento: null,
    valor_pago: 0,
    valor_solicitado: null,
    valor_reembolsado: null,
    valor_glosado: null,
    status: 'lancado',
    glosa: null,
    motivo_glosa: null,
    protocolo: null,
    numero_reembolso: null,
    data_solicitacao: null,
    exterior: false,
    moeda: null,
    valor_original: null,
    taxa_cambio: null,
    data_conversao: null,
    checklist: {},
    observacoes: null,
    lote_id: null,
    deleted: false,
    ...parcial,
  }
}

import type { StatusDespesa } from './tipos'

const REF = 'Comunicado "Fases das Solicitações de Reembolso" (11/10/2026)'

/** Fases e significados — texto do Comunicado de Fases. 'lancado' é estado só do app. */
export const STATUS: Record<StatusDespesa, { rotulo: string; descricao: string; ref: string }> = {
  lancado: { rotulo: 'Lançada (não solicitada)', descricao: 'Despesa registrada só neste app. Ainda não foi pedida no portal oficial.', ref: 'Estado interno do app' },
  recepcionado: { rotulo: 'Recepcionado', descricao: 'A solicitação foi recebida e registrada, mas sua análise ainda não foi iniciada. Nesta fase, ainda não há previsão de pagamento.', ref: REF },
  em_analise: { rotulo: 'Em análise', descricao: 'A equipe responsável está conferindo os documentos, os valores informados e as regras aplicáveis. O resultado da análise ainda não foi concluído.', ref: REF },
  analisado: { rotulo: 'Analisado', descricao: 'A análise foi concluída e foi identificado valor a ser reembolsado, de forma total ou parcial. O Portal apresentará a respectiva previsão de pagamento.', ref: REF },
  liberado: { rotulo: 'Liberado para pagamento', descricao: 'O reembolso foi aprovado, incluído no faturamento e liberado para pagamento.', ref: REF },
  cancelado: { rotulo: 'Cancelado', descricao: 'A solicitação foi cancelada, geralmente em razão de cancelamento realizado pelo próprio beneficiário no Portal.', ref: REF },
}

export const ORDEM_STATUS: StatusDespesa[] = ['lancado', 'recepcionado', 'em_analise', 'analisado', 'liberado', 'cancelado']

/** "Motivo da glosa" — Comunicado de Fases */
export const GLOSA_DESCRICAO =
  'A análise foi concluída com glosa. Em caso de glosa parcial, somente parte do valor será reembolsada; em caso de glosa total, não haverá valor a reembolsar. O Portal apresentará o motivo, como falta de documentação ou documento ilegível.'

/** Guia de Glosa — "1. Para que serve este guia" */
export const GLOSA_O_QUE_E =
  'Quando um reembolso é pago com valor menor que o solicitado, a diferença é chamada de glosa. O motivo fica registrado no campo Complemento da solicitação.'

export function rotuloStatus(s: StatusDespesa, glosa?: 'parcial' | 'total' | null): string {
  if (glosa) return `${STATUS[s].rotulo} · glosa ${glosa}`
  return STATUS[s].rotulo
}

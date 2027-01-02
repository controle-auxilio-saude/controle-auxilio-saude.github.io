import type { CategoriaId } from './categorias'

/** Campos comuns a toda linha sincronizada. */
export interface Linha {
  id: string
  user_id: string
  updated_at?: string
  deleted?: boolean
}

// IN 334/2026, art. 5º, I
export type SituacaoTitular = 'ativo' | 'inativo' | 'cedido' | 'pensionista'

export interface Titular extends Linha {
  /** Nome exibido (ex.: "Diogo"). Vazio: usa o nome do perfil no titular principal. D-035 */
  nome?: string | null
  /** 0 = titular principal (dono dos registros antigos, sem titular_id). D-035 */
  ordem?: number
  matricula: string | null
  cpf: string | null
  situacao: SituacaoTitular
  /** IN 334/2026, art. 4º, §§ 1º e 2º */
  renuncia_per_capita: boolean
  cnpjs_vinculados: string[]
}

// IN 334/2026, art. 5º, II, alíneas a–f
export type TipoDependente =
  | 'conjuge'
  | 'ex_conjuge_pensao'
  | 'filho'
  | 'enteado_tutelado_guarda'
  | 'ascendente_1grau'
  | 'tutela_curatela_guarda'

/** Parentesco para a escolha rápida "De quem é?" (o enquadramento legal fica em `tipo`). */
export type Parentesco = 'filho' | 'filha' | 'esposa' | 'mae' | 'pai' | 'outro'

export interface Dependente extends Linha {
  nome: string
  parentesco?: Parentesco | null
  cpf: string | null
  data_nascimento: string | null
  tipo: TipoDependente
  invalido_pcd: boolean
  estudante: boolean
  observacoes: string | null
}

/**
 * Situação da despesa. 'lancado' = só registrada no app (ainda não pedida no portal).
 * As demais são as fases do Comunicado "Fases das Solicitações de Reembolso".
 */
export type StatusDespesa = 'lancado' | 'recepcionado' | 'em_analise' | 'analisado' | 'liberado' | 'cancelado'

export interface ChecklistDespesa {
  marcados?: Record<string, boolean>
  data_prescricao?: string
  valor_coberto_plano?: number
}

export interface Despesa extends Linha {
  /** Titular do auxílio dono do registro; null = titular principal. D-035 */
  titular_id?: string | null
  beneficiario_id: string | null
  data_despesa: string
  competencia: string
  categoria: CategoriaId
  subcategoria: string | null
  prestador_nome: string | null
  prestador_doc: string | null
  prestador_tipo: 'PF' | 'PJ' | null
  prestador_registro: string | null
  numero_documento: string | null
  valor_pago: number
  valor_solicitado: number | null
  valor_reembolsado: number | null
  valor_glosado: number | null
  status: StatusDespesa
  glosa: 'parcial' | 'total' | null
  motivo_glosa: string | null
  protocolo: string | null
  numero_reembolso: string | null
  data_solicitacao: string | null
  exterior: boolean
  moeda: string | null
  valor_original: number | null
  taxa_cambio: number | null
  data_conversao: string | null
  checklist: ChecklistDespesa
  observacoes: string | null
  lote_id: string | null
}

export interface Anexo extends Linha {
  despesa_id: string
  storage_path: string
  nome: string
  mime: string | null
  tamanho: number | null
}

/** IN 334/2026, art. 10, § 1º (Redação dada pela IN 345): valor e data de início da vigência. */
export interface Limite extends Linha {
  /** null = vale para todos os titulares; preenchido = só deste titular. D-037 */
  titular_id?: string | null
  /** true = vale só no mês de início; senão, dele em diante. D-037 */
  so_mes?: boolean | null
  valor: number
  inicio_vigencia: string
  fonte: string | null
}

/** IN 334/2026, art. 10, §§ 4º a 7º */
export interface LimiteAdicional extends Linha {
  /** Titular do auxílio dono do registro; null = titular principal. D-035 */
  titular_id?: string | null
  ano: number
  valor: number
  ato: string | null
}

export interface Configuracoes extends Linha {
  data_inicial: string | null
  ano_base_ir: number | null
  irpf: Record<string, { dedutibilidade?: 'sim' | 'nao' | 'verificar'; codigo?: string; observacao?: string }>
  /** A chave da API da Anthropic NÃO fica aqui: só no aparelho (src/data/chaveIa.ts). */
  preferencias: { tema?: 'sistema' | 'claro' | 'escuro'; inatividadeMin?: number; iaAtiva?: boolean; modeloIa?: string; excedenteAcumulaNoAno?: boolean; /** Nome da visão que soma os titulares (padrão "Família"). D-035 */ nomeFamilia?: string }
}

export interface ModeloMapeamento extends Linha {
  nome: string
  mapeamento: Record<string, string>
}

export interface Perfil {
  id: string
  nome: string
  email: string
  consentimento_lgpd_em: string | null
  onboarding_concluido: boolean
  updated_at?: string
}

/** Valor recebido do auxílio-saúde (controle pessoal). */
export type FormaRecebimento = 'contracheque' | 'ted' | 'ordem_bancaria' | 'outro'

export interface Recebimento extends Linha {
  /** Titular do auxílio dono do registro; null = titular principal. D-035 */
  titular_id?: string | null
  data_recebimento: string
  valor: number
  forma: FormaRecebimento
  /** Mês das despesas a que o pagamento se refere (AAAA-MM), opcional. */
  competencia_referencia: string | null
  observacoes: string | null
}

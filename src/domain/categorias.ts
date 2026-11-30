/**
 * Categorias e subcategorias de despesa.
 *
 * Fonte das subcategorias: Matriz de Comprovação Documental
 * (docs/fontes/matriz-comprovacao-documental.md — Anexo I da Portaria DGP/PF nº 3.255/2026,
 * segundo o FAQ oficial). Os textos das colunas são transcrição LITERAL da matriz; o teste
 * `categorias.test.ts` confere linha a linha contra o arquivo da fonte.
 *
 * O agrupamento em categorias de gráfico e o inciso do art. 7º de cada linha NÃO constam da
 * matriz: são enquadramento feito por este app a partir do texto da IN DG/PF nº 334/2026, art. 7º
 * (ver docs/DECISOES.md, D-005). A matriz é exemplificativa (FAQ, "A lista de despesas e
 * documentos do Anexo I da Portaria é fechada e definitiva?").
 */

// ---------------------------------------------------------------------------
// Legenda da matriz (texto literal) — Matriz de Comprovação Documental, "Legenda"
// ---------------------------------------------------------------------------
export const LEGENDA_MATRIZ = {
  P1: 'Nota fiscal ou documento fiscal equivalente dispensa a apresentação de comprovante de pagamento apartado. No caso de apresentação de documento diverso, o comprovante de pagamento é exigido.',
  P2: 'Para plano de saúde ou odontológico, a apresentação de contracheque com o respectivo desconto, demonstrativo da operadora ou declaração de pagamento do plano emitida pelo sindicato ou associação dispensa a apresentação do comprovante de pagamento apartado; apresentação de boleto, isoladamente, não dispensa a apresentação do comprovante de pagamento apartado.',
  E1: 'Se o documento fiscal for emitido por pessoa jurídica, como hospital, clínica ou centro de tratamento, não se exige a identificação do profissional que executou o atendimento.',
  E2: 'Se o prestador do serviço for pessoa física, o documento fiscal deverá identificá-lo e indicar o respectivo registro profissional.',
} as const

export type CodigoLegenda = keyof typeof LEGENDA_MATRIZ

export const REF_MATRIZ = 'Matriz de Comprovação Documental (Anexo I da Portaria DGP/PF nº 3.255/2026, segundo o FAQ)'

// ---------------------------------------------------------------------------
// Categorias de gráfico
// ---------------------------------------------------------------------------
export type CategoriaId =
  | 'plano'
  | 'consultas'
  | 'hospitalar'
  | 'exames'
  | 'odontologia'
  | 'medicamentos'
  | 'vacinas'
  | 'oculos'
  | 'orteses'
  | 'nutricao'
  | 'fisioterapia'
  | 'psicoterapia'
  | 'nao_convencionais'
  | 'atividade_fisica'
  | 'exterior'

export interface Categoria {
  id: CategoriaId
  nome: string
  /** Inciso(s) do art. 7º da IN 334/2026 que fundamentam a categoria (enquadramento do app). */
  inciso: string
  /** Nome do ícone (lucide-react) usado na grade de lançamento rápido. */
  icone: string
}

// IN 334/2026, art. 7º, incisos I a X e parágrafo único
export const CATEGORIAS: readonly Categoria[] = [
  { id: 'plano', nome: 'Plano de saúde/odontológico', inciso: 'I', icone: 'ShieldPlus' }, // art. 7º, I
  { id: 'consultas', nome: 'Consultas', inciso: 'II', icone: 'Stethoscope' }, // art. 7º, II
  { id: 'hospitalar', nome: 'Hospitalar e cirurgia', inciso: 'II', icone: 'Hospital' }, // art. 7º, II
  { id: 'exames', nome: 'Exames', inciso: 'II', icone: 'Microscope' }, // art. 7º, II
  { id: 'odontologia', nome: 'Odontologia', inciso: 'II', icone: 'Smile' }, // art. 7º, II
  { id: 'medicamentos', nome: 'Medicamentos', inciso: 'V', icone: 'Pill' }, // art. 7º, V
  { id: 'vacinas', nome: 'Vacinas', inciso: 'VIII', icone: 'Syringe' }, // art. 7º, VIII
  { id: 'oculos', nome: 'Óculos e lentes', inciso: 'IX', icone: 'Glasses' }, // art. 7º, IX
  { id: 'orteses', nome: 'Órteses, próteses e equipamentos', inciso: 'IX', icone: 'Accessibility' }, // art. 7º, IX
  { id: 'nutricao', nome: 'Nutrição enteral', inciso: 'X', icone: 'Milk' }, // art. 7º, X
  { id: 'fisioterapia', nome: 'Fisioterapia e reabilitação', inciso: 'VI/VII', icone: 'Activity' }, // art. 7º, VI e VII
  { id: 'psicoterapia', nome: 'Psicoterapia e TEA', inciso: 'VI/VII', icone: 'Brain' }, // art. 7º, VI e VII
  { id: 'nao_convencionais', nome: 'Terapias não convencionais', inciso: 'VII', icone: 'Sparkles' }, // art. 7º, VII
  { id: 'atividade_fisica', nome: 'Atividade física', inciso: 'III/IV', icone: 'Dumbbell' }, // art. 7º, III e IV
  { id: 'exterior', nome: 'Exterior', inciso: 'art. 7º, parágrafo único', icone: 'Globe' }, // art. 7º, p.ú.
] as const

// ---------------------------------------------------------------------------
// Subcategorias = linhas da matriz
// ---------------------------------------------------------------------------
export type ComprovantePagamento = 'P1' | 'P2' | 'P1 e P2'

export interface Subcategoria {
  id: string
  categoria: CategoriaId
  /** Coluna "Despesa" da matriz (literal). */
  despesa: string
  /** Coluna "Documento da despesa" (literal). */
  documentoDespesa: string
  /** Coluna "Comprovante de pagamento" (literal). */
  comprovantePagamento: ComprovantePagamento
  /** Coluna "Documento técnico" (literal). "Dispensado" = não exigido. */
  documentoTecnico: string
  /** Coluna "Condições específicas de admissibilidade" (literal; '' = célula vazia). */
  condicoes: string
  /** Inciso do art. 7º da IN 334/2026 atribuído pelo app a esta linha. */
  inciso: string
  /** Validade máxima da prescrição em meses, quando a própria matriz a indica. */
  validadePrescricaoMeses?: number
  /** Exige registro no CREF (texto da matriz). */
  exigeCref?: boolean
}

const NF_EQ = 'Nota fiscal ou equivalente'
const NF_RECIBO_EQ = 'Nota fiscal, recibo ou equivalente'
const PRESC_IND_REL = 'Prescrição, indicação ou relatório médico'
const PRESC_HAB = 'Prescrição por profissional habilitado'
const E1_E2 = 'E1 ou E2'
const PROD_REG = 'Produto registrado ou autorizado pelos órgãos reguladores competentes'
const PROD_AUT_IND = 'Produto regularmente autorizado para uso pelos órgãos competentes e indicado por profissional legalmente habilitado'
const PROD_AUT = 'Produto regularmente autorizado para uso pelos órgãos competentes'

export const SUBCATEGORIAS: readonly Subcategoria[] = [
  // --- Plano de saúde/odontológico — IN 334, art. 7º, I
  { id: 'plano-saude-odonto', categoria: 'plano', inciso: 'I', despesa: 'Plano de saúde ou odontológico', documentoDespesa: 'Fatura, contracheque, boleto, demonstrativo da operadora ou declaração do sindicato ou associação', comprovantePagamento: 'P2', documentoTecnico: 'Dispensado', condicoes: '' },
  { id: 'coparticipacao', categoria: 'plano', inciso: 'I', despesa: 'Coparticipação', documentoDespesa: 'Fatura, contracheque, boleto com comprovante de pagamento, demonstrativo da operadora ou declaração do sindicato ou associação', comprovantePagamento: 'P2', documentoTecnico: 'Dispensado', condicoes: '' },
  { id: 'seguro-saude', categoria: 'plano', inciso: 'I', despesa: 'Seguro saúde', documentoDespesa: 'Contrato, fatura, contracheque, boleto ou demonstrativo da operadora', comprovantePagamento: 'P2', documentoTecnico: 'Dispensado', condicoes: '' },

  // --- Consultas — IN 334, art. 7º, II
  { id: 'consultas', categoria: 'consultas', inciso: 'II', despesa: 'Consultas médicas, odontológicas, psicológicas ou nutricionais', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },

  // --- Hospitalar e cirurgia — IN 334, art. 7º, II
  { id: 'internacao', categoria: 'hospitalar', inciso: 'II', despesa: 'Internação hospitalar', documentoDespesa: 'Nota fiscal, fatura hospitalar ou equivalente', comprovantePagamento: 'P1', documentoTecnico: PRESC_IND_REL, condicoes: E1_E2 },
  { id: 'cirurgia', categoria: 'hospitalar', inciso: 'II', despesa: 'Cirurgia médica ou odontológica', documentoDespesa: 'Nota fiscal, fatura hospitalar ou equivalente', comprovantePagamento: 'P1', documentoTecnico: PRESC_IND_REL, condicoes: E1_E2 },
  { id: 'home-care', categoria: 'hospitalar', inciso: 'II', despesa: 'Assistência domiciliar ou Home Care', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_IND_REL, condicoes: E1_E2 },

  // --- Exames — IN 334, art. 7º, II
  { id: 'exames', categoria: 'exames', inciso: 'II', despesa: 'Exames laboratoriais, de imagem e diagnósticos', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Solicitação médica', condicoes: E1_E2 },

  // --- Odontologia — IN 334, art. 7º, II
  { id: 'procedimentos-odontologicos', categoria: 'odontologia', inciso: 'II', despesa: 'Procedimentos odontológicos (restauração, profilaxia)', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },

  // --- Medicamentos — IN 334, art. 7º, V
  { id: 'medicamentos', categoria: 'medicamentos', inciso: 'V', despesa: 'Medicamentos', documentoDespesa: 'Nota fiscal ou cupom fiscal', comprovantePagamento: 'P1', documentoTecnico: 'Prescrição médica', condicoes: PROD_REG },
  { id: 'medicamento-uso-continuo', categoria: 'medicamentos', inciso: 'V', despesa: 'Medicamento de uso contínuo', documentoDespesa: 'Nota fiscal ou cupom fiscal', comprovantePagamento: 'P1', documentoTecnico: 'Prescrição médica com até 12 meses', condicoes: PROD_REG, validadePrescricaoMeses: 12 },
  { id: 'medicamentos-manipulados', categoria: 'medicamentos', inciso: 'V', despesa: 'Medicamentos manipulados', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Prescrição médica', condicoes: PROD_REG },

  // --- Vacinas — IN 334, art. 7º, VIII
  { id: 'vacinas', categoria: 'vacinas', inciso: 'VIII', despesa: 'Vacinas e imunobiológicos', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: 'Produto regularmente autorizado para uso pelos órgãos competentes e administrado ou fornecido por estabelecimento ou profissional legalmente habilitado' },

  // --- Óculos e lentes — IN 334, art. 7º, IX
  { id: 'oculos-lentes', categoria: 'oculos', inciso: 'IX', despesa: 'Óculos e lentes corretivas', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Prescrição oftalmológica com até 12 meses', condicoes: PROD_AUT_IND, validadePrescricaoMeses: 12 },
  { id: 'armacao', categoria: 'oculos', inciso: 'IX', despesa: 'Armação de óculos de grau', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: '' },

  // --- Órteses, próteses e equipamentos — IN 334, art. 7º, IX
  { id: 'proteses-orteses', categoria: 'orteses', inciso: 'IX', despesa: 'Próteses, órteses e dispositivos médicos assistivos', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_IND_REL, condicoes: PROD_AUT_IND },
  { id: 'equipamentos-apoio', categoria: 'orteses', inciso: 'IX', despesa: 'Equipamentos ou materiais de apoio à saúde', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_IND_REL, condicoes: PROD_AUT_IND },
  { id: 'aparelho-auditivo', categoria: 'orteses', inciso: 'IX', despesa: 'Aparelho auditivo', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'palmilhas-calcados', categoria: 'orteses', inciso: 'IX', despesa: 'Palmilhas e calçados ortopédicos', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'cadeira-rodas', categoria: 'orteses', inciso: 'IX', despesa: 'Cadeira de rodas', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'andador', categoria: 'orteses', inciso: 'IX', despesa: 'Andador', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'muletas-bengalas', categoria: 'orteses', inciso: 'IX', despesa: 'Muletas, bengalas', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'cpap', categoria: 'orteses', inciso: 'IX', despesa: 'CPAP para apneia', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'oximetro', categoria: 'orteses', inciso: 'IX', despesa: 'Oxímetro domiciliar', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'monitor-glicemia', categoria: 'orteses', inciso: 'IX', despesa: 'Monitor de glicemia', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },
  { id: 'aparelho-pressao', categoria: 'orteses', inciso: 'IX', despesa: 'Aparelho para aferição de pressão arterial', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: PRESC_HAB, condicoes: PROD_AUT },

  // --- Nutrição enteral — IN 334, art. 7º, X
  { id: 'dietas-enterais', categoria: 'nutricao', inciso: 'X', despesa: 'Dietas enterais e fórmulas ou preparações nutricionais destinadas à terapia nutricional enteral', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Prescrição de profissional legalmente habilitado', condicoes: 'Exige indicação clínica expressa e período de utilização definido ou condicionado à reavaliação, desde que não estejam integralmente cobertas por planos de assistência à saúde, privados ou de autogestão, seguro saúde ou programa institucional' },

  // --- Fisioterapia e reabilitação — IN 334, art. 7º, VI e VII
  { id: 'fisio-fono-to', categoria: 'fisioterapia', inciso: 'VI/VII', despesa: 'Sessões de fisioterapia, fonoaudiologia e terapia ocupacional', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Indicação médica no início do tratamento', condicoes: E1_E2 },
  { id: 'quiropraxia', categoria: 'fisioterapia', inciso: 'VI/VII', despesa: 'Quiropraxia', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'osteopatia', categoria: 'fisioterapia', inciso: 'VI/VII', despesa: 'Osteopatia', documentoDespesa: NF_RECIBO_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'rpg', categoria: 'fisioterapia', inciso: 'VI/VII', despesa: 'RPG (Reeducação Postural Global)', documentoDespesa: NF_RECIBO_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'hidroterapia', categoria: 'fisioterapia', inciso: 'VI/VII', despesa: 'Hidroterapia', documentoDespesa: NF_RECIBO_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },

  // --- Psicoterapia e TEA — IN 334, art. 7º, VI e VII
  { id: 'psicoterapia', categoria: 'psicoterapia', inciso: 'VI/VII', despesa: 'Sessões de psicoterapia', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'tea-aba', categoria: 'psicoterapia', inciso: 'VI/VII', despesa: 'Terapias para transtorno do espectro autista, inclusive ABA', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },

  // --- Terapias não convencionais — IN 334, art. 7º, VII
  { id: 'nao-convencionais', categoria: 'nao_convencionais', inciso: 'VII', despesa: 'Procedimentos clínicos não convencionais', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Indicação ou recomendação por profissional legalmente habilitado e compatível com a respectiva área de atuação', condicoes: E1_E2 },
  { id: 'acupuntura', categoria: 'nao_convencionais', inciso: 'VII', despesa: 'Acupuntura', documentoDespesa: NF_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },

  // --- Atividade física — IN 334, art. 7º, III (estabelecimentos/profissionais) e IV (programas coletivos de bem-estar)
  { id: 'pilates', categoria: 'atividade_fisica', inciso: 'III', despesa: 'Pilates', documentoDespesa: NF_RECIBO_EQ, comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'atividade-fisica', categoria: 'atividade_fisica', inciso: 'III', despesa: 'Atividade física', documentoDespesa: 'Nota fiscal, contrato ou demonstrativo da plataforma', comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: E1_E2 },
  { id: 'academias', categoria: 'atividade_fisica', inciso: 'III', despesa: 'Academias e centros esportivos', documentoDespesa: 'Nota fiscal ou contrato', comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: '' },
  { id: 'programas-bem-estar', categoria: 'atividade_fisica', inciso: 'IV', despesa: 'Programas ou planos coletivos de atividade física e bem-estar (Wellhub, TotalPass, Gympass, outros)', documentoDespesa: 'Nota fiscal, recibo, contrato ou demonstrativo da plataforma', comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: 'E1' },
  { id: 'personal-trainer', categoria: 'atividade_fisica', inciso: 'III', despesa: 'Personal trainer', documentoDespesa: 'Nota fiscal, recibo, contrato ou demonstrativo da plataforma', comprovantePagamento: 'P1', documentoTecnico: 'Dispensado', condicoes: 'Profissional habilitado e registrado no CREF', exigeCref: true },

  // --- Exterior — IN 334, art. 7º, parágrafo único (modificador aplicável a qualquer linha; ver D-006)
  { id: 'exterior', categoria: 'exterior', inciso: 'parágrafo único', despesa: 'Despesa com saúde realizada no exterior', documentoDespesa: 'Documento fiscal conforme regras do país em que for emitido, acompanhado de tradução simples. No caso de invoice ou fatura, apresentar também comprovante de pagamento', comprovantePagamento: 'P1 e P2', documentoTecnico: 'Quando exigível para as despesas realizadas em território nacional', condicoes: 'Regularidade da habilitação profissional e dos produtos segundo a legislação local; aplica-se E1 ou E2' },
] as const

// ---------------------------------------------------------------------------
// Divergências apontadas pela própria matriz (seção "Divergências entre fontes")
// Exibidas como ajuda/checklist; o app NÃO resolve a divergência, só informa.
// ---------------------------------------------------------------------------
export interface Divergencia {
  id: string
  subcategorias: string[]
  titulo: string
  texto: string
  fontes: string[]
}

export const DIVERGENCIAS: readonly Divergencia[] = [
  {
    id: 'vacina-comprovante',
    subcategorias: ['vacinas'],
    titulo: 'Comprovante de vacinação',
    texto:
      'A Matriz e o FAQ dispensam documento técnico para vacinas. O Guia Ilustrado pede também o comprovante de vacinação identificando o imunizante aplicado. Recomendação (não exigência expressa da Matriz): anexe os dois.',
    fontes: ['Matriz — Vacinas e imunobiológicos', 'FAQ — "Será sempre obrigatória a apresentação de prescrição médica para vacinas"', 'Guia Ilustrado — 11. Vacinas'],
  },
  {
    id: 'armacao-com-lentes',
    subcategorias: ['armacao'],
    titulo: 'Armação só junto com as lentes',
    texto:
      'A Matriz dispensa documento técnico para a armação. O Guia Ilustrado diz que a armação só é reembolsável se adquirida junto com as lentes corretivas para o mesmo beneficiário.',
    fontes: ['Matriz — Armação de óculos de grau', 'Guia Ilustrado — 5. Lentes corretivas'],
  },
  {
    id: 'exterior-cambio',
    subcategorias: ['exterior'],
    titulo: 'Taxa de câmbio na despesa no exterior',
    texto:
      'O FAQ fala em "taxa de câmbio oficial adotada pela Administração na data da realização da despesa". O Guia Ilustrado especifica a taxa oficial do BCB da data da despesa (não a do fechamento do cartão), comprovante oficial de conversão do BCB e o CNPJ padrão 72.892.768/0001-28 – PRESTADOR REEMBOLSO INTERNACIONAL.',
    fontes: ['FAQ — "Despesas realizadas no exterior podem ser reembolsadas?"', 'Guia Ilustrado — 9. Reembolso internacional'],
  },
] as const

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------
export function getCategoria(id: CategoriaId): Categoria {
  const c = CATEGORIAS.find((x) => x.id === id)
  if (!c) throw new Error(`Categoria desconhecida: ${id}`)
  return c
}

export function getSubcategoria(id: string): Subcategoria {
  const s = SUBCATEGORIAS.find((x) => x.id === id)
  if (!s) throw new Error(`Subcategoria desconhecida: ${id}`)
  return s
}

export function subcategoriasDa(categoria: CategoriaId): Subcategoria[] {
  return SUBCATEGORIAS.filter((s) => s.categoria === categoria)
}

/** Códigos da legenda (E1/E2) citados na coluna de condições. */
export function codigosCondicao(s: Subcategoria): CodigoLegenda[] {
  return (['E1', 'E2'] as const).filter((c) => new RegExp(`\\b${c}\\b`).test(s.condicoes))
}

export function documentoTecnicoExigido(s: Subcategoria): boolean {
  return s.documentoTecnico !== 'Dispensado'
}

export function divergenciasDa(subcategoriaId: string): Divergencia[] {
  return DIVERGENCIAS.filter((d) => d.subcategorias.includes(subcategoriaId))
}

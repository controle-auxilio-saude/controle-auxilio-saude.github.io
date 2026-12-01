import type { CategoriaId } from './categorias'

/**
 * Classificação automática por palavras-chave (importação). É só uma sugestão, com nível de
 * confiança; o usuário revisa antes de salvar. As palavras vêm dos exemplos do pedido e dos
 * nomes das linhas da Matriz.
 */
interface Regra {
  categoria: CategoriaId
  subcategoria: string
  termos: string[]
  /** Termos que identificam a categoria com segurança (confiança alta). */
  fortes?: string[]
}

const REGRAS: Regra[] = [
  { categoria: 'atividade_fisica', subcategoria: 'programas-bem-estar', termos: ['wellhub', 'gympass', 'totalpass', 'total pass'], fortes: ['wellhub', 'gympass', 'totalpass', 'total pass'] },
  { categoria: 'atividade_fisica', subcategoria: 'personal-trainer', termos: ['personal', 'cref'], fortes: ['personal trainer'] },
  { categoria: 'atividade_fisica', subcategoria: 'pilates', termos: ['pilates'], fortes: ['pilates'] },
  { categoria: 'atividade_fisica', subcategoria: 'academias', termos: ['smart fit', 'smartfit', 'academia', 'bluefit', 'bodytech', 'crossfit', 'natacao', 'musculacao', 'centro esportivo', 'yoga', 'judo', 'karate', 'jiu'], fortes: ['smart fit', 'smartfit', 'academia', 'bluefit', 'bodytech'] },
  { categoria: 'medicamentos', subcategoria: 'medicamentos-manipulados', termos: ['manipulacao', 'manipulado', 'farmacia de manipulacao'], fortes: ['manipulacao'] },
  { categoria: 'medicamentos', subcategoria: 'medicamentos', termos: ['farmacia', 'drogaria', 'drogasil', 'raia', 'pague menos', 'pacheco', 'panvel', 'remedio', 'medicamento'], fortes: ['farmacia', 'drogaria', 'drogasil', 'droga raia'] },
  { categoria: 'exames', subcategoria: 'exames', termos: ['laboratorio', 'exame', 'diagnostico', 'imagem', 'raio x', 'ressonancia', 'tomografia', 'ultrassom', 'hemograma', 'fleury', 'dasa', 'sabin', 'hermes pardini', 'bioimpedancia'], fortes: ['laboratorio', 'exame'] },
  { categoria: 'fisioterapia', subcategoria: 'fisio-fono-to', termos: ['fisio', 'fonoaudiolog', 'fono', 'terapia ocupacional', 'crefito'], fortes: ['fisioterapia', 'fisio'] },
  { categoria: 'fisioterapia', subcategoria: 'rpg', termos: ['rpg', 'reeducacao postural'], fortes: ['rpg'] },
  { categoria: 'fisioterapia', subcategoria: 'hidroterapia', termos: ['hidroterapia'], fortes: ['hidroterapia'] },
  { categoria: 'fisioterapia', subcategoria: 'osteopatia', termos: ['osteopat'], fortes: ['osteopat'] },
  { categoria: 'fisioterapia', subcategoria: 'quiropraxia', termos: ['quiropra'], fortes: ['quiropra'] },
  { categoria: 'psicoterapia', subcategoria: 'tea-aba', termos: ['aba', 'autis', 'tea '], fortes: ['autis'] },
  { categoria: 'psicoterapia', subcategoria: 'psicoterapia', termos: ['psicoterapia', 'psicolog', 'terapia', 'crp'], fortes: ['psicoterapia'] },
  { categoria: 'nao_convencionais', subcategoria: 'acupuntura', termos: ['acupuntura'], fortes: ['acupuntura'] },
  { categoria: 'vacinas', subcategoria: 'vacinas', termos: ['vacina', 'imuniza', 'imunobiolog'], fortes: ['vacina'] },
  { categoria: 'oculos', subcategoria: 'armacao', termos: ['armacao'], fortes: ['armacao'] },
  { categoria: 'oculos', subcategoria: 'oculos-lentes', termos: ['otica', 'oculos', 'lente', 'lentes'], fortes: ['otica', 'oculos'] },
  { categoria: 'orteses', subcategoria: 'aparelho-auditivo', termos: ['aparelho auditivo', 'auditivo'], fortes: ['aparelho auditivo'] },
  { categoria: 'orteses', subcategoria: 'cpap', termos: ['cpap'], fortes: ['cpap'] },
  { categoria: 'orteses', subcategoria: 'palmilhas-calcados', termos: ['palmilha', 'ortopedic'], fortes: ['palmilha'] },
  { categoria: 'orteses', subcategoria: 'proteses-orteses', termos: ['protese', 'ortese'], fortes: ['protese', 'ortese'] },
  { categoria: 'orteses', subcategoria: 'monitor-glicemia', termos: ['glicemia', 'glicosimetro'], fortes: ['glicemia'] },
  { categoria: 'orteses', subcategoria: 'oximetro', termos: ['oximetro'], fortes: ['oximetro'] },
  { categoria: 'orteses', subcategoria: 'aparelho-pressao', termos: ['aparelho de pressao', 'esfigmomanometro'], fortes: ['aparelho de pressao'] },
  { categoria: 'nutricao', subcategoria: 'dietas-enterais', termos: ['enteral', 'dieta enteral', 'formula nutricional'], fortes: ['enteral'] },
  { categoria: 'plano', subcategoria: 'coparticipacao', termos: ['coparticipacao', 'co-participacao'], fortes: ['coparticipacao'] },
  { categoria: 'plano', subcategoria: 'seguro-saude', termos: ['seguro saude', 'bradesco saude', 'sulamerica'], fortes: ['seguro saude'] },
  { categoria: 'plano', subcategoria: 'plano-saude-odonto', termos: ['plano de saude', 'unimed', 'amil', 'hapvida', 'geap', 'pf saude', 'assefaz', 'odontoprev', 'mensalidade plano', 'plano odonto', 'operadora'], fortes: ['plano de saude', 'unimed', 'amil', 'hapvida', 'geap', 'pf saude', 'odontoprev'] },
  { categoria: 'hospitalar', subcategoria: 'internacao', termos: ['hospital', 'internacao'], fortes: ['internacao'] },
  { categoria: 'hospitalar', subcategoria: 'cirurgia', termos: ['cirurgia', 'cirurgic'], fortes: ['cirurgia'] },
  { categoria: 'hospitalar', subcategoria: 'home-care', termos: ['home care', 'assistencia domiciliar'], fortes: ['home care'] },
  { categoria: 'odontologia', subcategoria: 'procedimentos-odontologicos', termos: ['odonto', 'dentista', 'restauracao', 'profilaxia', 'canal', 'cro'], fortes: ['restauracao', 'profilaxia'] },
  { categoria: 'consultas', subcategoria: 'consultas', termos: ['consulta', 'clinica', 'medico', 'dr ', 'dra ', 'nutricionista', 'crm'], fortes: ['consulta'] },
]

export interface Sugestao {
  categoria: CategoriaId
  subcategoria: string
  confianca: 'alta' | 'media' | 'baixa'
  termo: string
}

const norm = (s: string): string => ` ${s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

export function classificar(...textos: Array<string | null | undefined>): Sugestao | null {
  const t = norm(textos.filter(Boolean).join(' '))
  if (!t.trim()) return null
  // 1º: termo forte; 2º: qualquer termo. Termos curtos precisam casar como palavra inteira.
  for (const fase of ['forte', 'fraco'] as const) {
    for (const r of REGRAS) {
      const lista = fase === 'forte' ? (r.fortes ?? []) : r.termos
      for (const termo of lista) {
        const tn = norm(termo).trim()
        const casa = tn.length <= 4 ? t.includes(` ${tn} `) : t.includes(tn)
        if (casa) return { categoria: r.categoria, subcategoria: r.subcategoria, confianca: fase === 'forte' ? 'alta' : 'media', termo }
      }
    }
  }
  return null
}

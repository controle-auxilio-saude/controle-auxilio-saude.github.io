import { processarTermo } from './busca'

/** Avisos fixos que o tira-dúvidas sempre mostra quando o tema aparece na pergunta. */
export interface AvisoTema {
  id: string
  titulo: string
  texto: string
  fontes: string
  gatilhos: string[]
}

export const AVISOS_TEMA: AvisoTema[] = [
  {
    id: 'limite',
    titulo: 'Limite mensal',
    texto:
      'A IN 334/2026 não traz o valor do limite mensal: ele é fixado em ato do Diretor-Geral (art. 10). O valor de R$ 1.300,00 e a Portaria DG/PF 19.092/2026 aparecem só no resumo jornalístico (fonte secundária). O app usa R$ 1.300,00 como padrão editável. O excedente não gera crédito nem saldo acumulado (art. 10, § 8º).',
    fontes: 'IN 334/2026, art. 10; resumo jornalístico (fonte secundária)',
    gatilhos: ['limite', 'teto', 'maximo', 'quanto', '1300', '1.300', 'valor mensal'],
  },
  {
    id: 'per-capita',
    titulo: 'Cumulação com o per capita',
    texto:
      'A IN 334/2026 veda receber o auxílio-saúde junto com a participação da União no custeio da saúde suplementar (per capita) e exige renúncia formal (arts. 4º e 6º, III). O Parecer nº 988/2026/CONJUR-MJSP opina pela possibilidade de cumulação no caso de planos de autogestão (como o PF Saúde). O Parecer é opinativo e não há ato de aprovação nas fontes carregadas.',
    fontes: 'IN 334/2026, arts. 4º e 6º, III; Parecer nº 988/2026/CONJUR-MJSP (opinativo)',
    gatilhos: ['per capita', 'percapita', 'cumul', 'acumul', 'renuncia', 'pf saude', 'autogestao', 'geap', 'assefaz', 'opcao'],
  },
  {
    id: 'dependentes',
    titulo: 'Dependentes',
    texto:
      'A IN 334/2026 admite apenas ascendentes de 1º grau (pai e mãe) com dependência econômica comprovada. O resumo jornalístico cita avós, mas prevalece a IN.',
    fontes: 'IN 334/2026, art. 5º, II, e; resumo jornalístico (fonte secundária)',
    gatilhos: ['dependente', 'avo', 'avos', 'pais', 'mae', 'pai', 'ascendente', 'filho', 'conjuge', 'enteado'],
  },
  {
    id: 'data-inicial-ir',
    titulo: 'Data inicial e imposto de renda',
    texto:
      'A data de 06/04/2026 como início das despesas elegíveis e a não incidência de imposto de renda aparecem só na fonte secundária (resumo jornalístico). A IN 334/2026 (art. 2º) define a natureza indenizatória do auxílio. Confirme nas fontes oficiais e no informe de rendimentos.',
    fontes: 'IN 334/2026, art. 2º; resumo jornalístico (fonte secundária)',
    gatilhos: ['imposto', 'irpf', 'ir ', 'declaracao', 'retroativ', 'desde quando', 'data inicial', 'a partir de', 'comeca', '06/04', 'abril'],
  },
]

export function avisosDaPergunta(pergunta: string): AvisoTema[] {
  const p = ` ${pergunta.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()} `
  const radicais = new Set(pergunta.split(/[^\p{L}\p{N}]+/u).map(processarTermo).filter(Boolean))
  return AVISOS_TEMA.filter((a) => a.gatilhos.some((g) => p.includes(g.length <= 3 ? ` ${g.trim()} ` : g) || radicais.has(processarTermo(g) ?? '')))
}

/** Perguntas rápidas: cada uma usa uma consulta preparada e o tema do aviso fixo. */
export const PERGUNTAS_RAPIDAS: Array<{ rotulo: string; consulta: string; tema?: string }> = [
  { rotulo: 'Qual o limite mensal?', consulta: 'limite mensal ressarcimento beneficiário titular vigência', tema: 'limite' },
  { rotulo: 'Quem pode ser dependente?', consulta: 'dependentes do titular cônjuge filho enteado ascendentes', tema: 'dependentes' },
  { rotulo: 'Academia é reembolsável?', consulta: 'academias atividades físicas mensalidades Wellhub personal' },
  { rotulo: 'Como pedir medicamentos?', consulta: 'medicamentos prescrição uso contínuo manipulados' },
  { rotulo: 'Óculos e lentes', consulta: 'óculos lentes corretivas armação prescrição oftalmológica' },
  { rotulo: 'Despesa no exterior', consulta: 'exterior câmbio tradução simples internacional' },
  { rotulo: 'Posso acumular com o per capita?', consulta: 'cumulação participação da União custeio per capita renúncia autogestão', tema: 'per-capita' },
  { rotulo: 'O que é glosa?', consulta: 'glosa motivo Complemento justificativa recurso' },
  { rotulo: 'Fases do reembolso', consulta: 'situação Recepcionado Em análise Analisado Liberado para pagamento Cancelado' },
]

export const NAO_CONSTA = 'Isso não está nos documentos oficiais carregados. Consulte a DGP/PF ou a Central de Atendimento (0800 997 6800).'

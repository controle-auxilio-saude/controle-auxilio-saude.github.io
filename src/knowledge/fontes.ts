/** Metadados dos documentos de docs/fontes/ (peso: 1 = mais forte). */
export interface Fonte {
  id: string
  titulo: string
  curto: string
  peso: 1 | 2 | 3 | 4
  ressalva?: string
}

export const FONTES: Fonte[] = [
  { id: 'in-334-2026-texto-integral', titulo: 'IN DG/PF nº 334/2026, alterada pela IN DG/PF nº 345/2026', curto: 'IN 334/2026', peso: 1 },
  { id: 'matriz-comprovacao-documental', titulo: 'Matriz de Comprovação Documental (Anexo I da Portaria DGP/PF 3.255/2026, segundo o FAQ)', curto: 'Matriz', peso: 2 },
  { id: 'faq-oficial', titulo: 'FAQ oficial — Auxílio-Saúde: Dúvidas Frequentes e Orientações', curto: 'FAQ', peso: 2 },
  { id: 'parecer-988-2026-conjur-texto-integral', titulo: 'Parecer nº 988/2026/CONJUR-MJSP/CGU/AGU', curto: 'Parecer 988/2026', peso: 3, ressalva: 'Parecer opinativo, submetido "À consideração". Não há ato de aprovação nas fontes carregadas e ele não altera, por si só, a IN 334/2026.' },
  { id: 'guia-ilustrado-reembolso', titulo: 'Guia Prático e Ilustrado – Plataforma Auxílio-Saúde', curto: 'Guia Ilustrado', peso: 3 },
  { id: 'guia-glosa-justificativa', titulo: 'Guia: como conferir o motivo da glosa e enviar a justificativa', curto: 'Guia de Glosa', peso: 3 },
  { id: 'comunicado-fases-reembolso', titulo: 'Comunicado "Fases das Solicitações de Reembolso" (11/10/2026)', curto: 'Comunicado de Fases', peso: 3 },
  { id: 'boletos-pf-saude', titulo: 'Como encontrar seus boletos antigos — PF Saúde', curto: 'Boletos PF Saúde', peso: 3 },
  { id: 'resumo-lei-fonte-secundaria', titulo: 'Resumo jornalístico da lei (fonte secundária)', curto: 'Resumo jornalístico', peso: 4, ressalva: 'Fonte secundária (resumo estilo notícia). Onde divergir da IN 334/2026, prevalece a IN.' },
]

export const fonte = (id: string): Fonte => FONTES.find((f) => f.id === id) ?? { id, titulo: id, curto: id, peso: 4 }

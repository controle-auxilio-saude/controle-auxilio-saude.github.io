/**
 * Textos legais do app (LGPD). TODOS PENDENTES DE REVISÃO JURÍDICA.
 * Mudou a política? Atualize VERSAO_POLITICA: quem já tem conta verá a tela de aceite de novo.
 */

// REVISÃO JURÍDICA — data/versão da política exibida e registrada no aceite
export const VERSAO_POLITICA = '2026-12-03'
export const DATA_POLITICA = '03/12/2026'

// Canal de contato do controlador para assuntos de privacidade (autorizado pelo responsável)
export const CONTATO_PRIVACIDADE = 'diogo40123@gmail.com'

// REVISÃO JURÍDICA — consentimento específico e destacado para dados sensíveis (LGPD, art. 11, I)
// e para dados de crianças e adolescentes cadastrados como dependentes (art. 14, § 1º)
export const TEXTO_CONSENTIMENTO_DADOS =
  'Autorizo o tratamento dos meus dados pessoais, inclusive dados de saúde, e dos dados dos dependentes que eu cadastrar — inclusive de crianças e adolescentes, dos quais declaro ser pai, mãe ou responsável legal —, para o controle das minhas despesas e reembolsos neste aplicativo, conforme a Política de Privacidade.'

// REVISÃO JURÍDICA — consentimento específico e em destaque para a transferência internacional
// (LGPD, art. 33, VIII), com informação prévia do caráter internacional
export const TEXTO_CONSENTIMENTO_TRANSFERENCIA =
  'Estou ciente e concordo que esses dados ficam armazenados em servidores do provedor Supabase localizados nos Estados Unidos (transferência internacional de dados).'

/** A conta aceitou a versão atual da política? (versão registrada nos metadados do usuário no Supabase Auth) */
export function aceitouPoliticaAtual(metadados: Record<string, unknown> | null | undefined): boolean {
  return metadados?.versao_politica === VERSAO_POLITICA
}

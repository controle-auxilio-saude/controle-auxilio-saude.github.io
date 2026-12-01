import Anthropic from '@anthropic-ai/sdk'
import { fonte } from './fontes'
import type { Resultado } from './busca'

/**
 * Modo IA (opcional, desligado por padrão). Usa a chave da API do próprio usuário, direto do
 * navegador. Envia SÓ a pergunta e os trechos recuperados das normas — nunca dados de despesas.
 */
export const MODELO_PADRAO = 'claude-opus-5-5'

const SISTEMA = `Você responde dúvidas sobre o auxílio-saúde usando EXCLUSIVAMENTE os trechos de documentos fornecidos na mensagem do usuário.
Regras:
- Use apenas o que está nos trechos. Não use conhecimento externo, não presuma e não complete lacunas.
- Cite a fonte de cada afirmação entre colchetes, com o número do trecho e a referência, por exemplo: [1: IN 334/2026, Art. 10].
- Se os trechos não trouxerem a resposta, diga exatamente: "Não consta nos documentos carregados." e, se útil, indique qual trecho chega mais perto.
- Quando houver conflito, a IN 334/2026 prevalece sobre o FAQ, a Matriz e os guias; o resumo jornalístico é fonte secundária; o Parecer 988/2026 é opinativo. Diga isso quando for relevante.
- Responda em português do Brasil, em até 3 parágrafos curtos. Você não fala em nome de nenhum órgão.`

export async function perguntarIA(chave: string, pergunta: string, trechos: Resultado[], modelo = MODELO_PADRAO): Promise<string> {
  const cliente = new Anthropic({ apiKey: chave, dangerouslyAllowBrowser: true })
  const contexto = trechos.map((t, i) => `<trecho n="${i + 1}" fonte="${fonte(t.doc).curto}" secao="${t.secao}">\n${t.texto}\n</trecho>`).join('\n\n')
  const resposta = await cliente.beta.messages.create({
    model: modelo,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SISTEMA,
    messages: [{ role: 'user', content: `${contexto}\n\nPergunta: ${pergunta}` }],
  })
  if (resposta.stop_reason === 'refusal') return 'A IA não respondeu a esta pergunta. Use os trechos encontrados abaixo.'
  return resposta.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim()
}

export function mensagemErroIA(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Chave da API inválida. Confira em Configurações.'
  if (e instanceof Anthropic.RateLimitError) return 'Limite de uso da API atingido. Tente mais tarde.'
  if (e instanceof Anthropic.APIConnectionError) return 'Sem conexão com a API. Verifique a internet.'
  if (e instanceof Anthropic.APIError) return `Erro da API (${e.status}).`
  return 'Não foi possível consultar a IA.'
}

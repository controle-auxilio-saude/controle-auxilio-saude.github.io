# Textos para REVISÃO JURÍDICA (LGPD)

Todos os textos legais do app estão marcados no código com o comentário `REVISÃO JURÍDICA`.
Este documento indica onde estão e as premissas usadas, para facilitar a revisão.

| Texto | Onde está | Premissas |
|---|---|---|
| Política de Privacidade (10 seções) | `src/features/privacidade/Politica.tsx` (rota `#/privacidade`) | Ver abaixo |
| Consentimento para dados pessoais e de saúde, inclusive de dependentes menores | `TEXTO_CONSENTIMENTO_DADOS` em `src/features/privacidade/textos.ts` | LGPD art. 11, I (consentimento específico e destacado); art. 14, § 1º (pai, mãe ou responsável) |
| Consentimento para a transferência internacional | `TEXTO_CONSENTIMENTO_TRANSFERENCIA` (mesmo arquivo) | LGPD art. 33, VIII (consentimento específico e em destaque, com informação prévia do caráter internacional) |
| Tela de novo aceite para quem já tem conta | `src/features/privacidade/Reconsentimento.tsx` | Mudança relevante da política pede novo consentimento |
| Aviso de app independente (rodapé, cadastro, relatórios) | `AVISO_INDEPENDENTE` em `src/domain/avisos.ts` | — |

## Premissas de fato (conferidas no código e na configuração)
- **Controlador:** pessoa física (desenvolvedor do app); app gratuito e não oficial, sem vínculo com a Polícia Federal.
  **Ponto para o revisor:** o art. 9º, III, pede a identidade do controlador; hoje a política traz só o e-mail de contato.
- **Canal de contato:** diogo40123@gmail.com (autorizado pelo responsável).
- **Operador:** Supabase (banco, autenticação e arquivos). **Região do projeto: EUA (us-east-2)** — confirmada pelo responsável.
- **Hospedagem do site:** GitHub Pages (entrega as páginas; não recebe os dados de despesas).
- **Anthropic:** só se o usuário ligar o modo IA com a própria chave; envia apenas a pergunta e trechos das normas.
- **Dados tratados:** os das tabelas em `supabase/migrations/` (perfil, titular, dependentes, despesas, anexos, limites, recebimentos, configurações).
- **Armazenamento local:** IndexedDB (cópia offline), sessão do login, tema e controle de tentativas de login; apagados ao sair, exceto o tema.
- **Retenção:** enquanto a conta existir; a exclusão apaga banco e arquivos na hora. Cópias de segurança e registros do provedor seguem as regras dele (texto genérico — **conferir com o plano contratado no Supabase**).
- **Registro do consentimento:** data em `perfis.consentimento_lgpd_em` (no cadastro) e versão + data do aceite nos metadados do usuário no Supabase Auth (`versao_politica`, `politica_aceita_em`).

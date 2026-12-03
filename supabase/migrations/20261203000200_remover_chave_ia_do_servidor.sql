-- Remove a chave da API da Anthropic que versões anteriores do app gravavam em
-- configuracoes.preferencias (texto puro). A partir desta versão a chave fica só no aparelho
-- (src/data/chaveIa.ts) e o sync nunca a envia.
-- Impacto: quem usa o modo IA precisa digitar a chave de novo em cada aparelho — exceto no aparelho
-- onde ela já estava salva, que a move para o armazenamento local na abertura do app.
--
-- Para desfazer: não há como recuperar as chaves apagadas (e não é desejável). A reversão do código
-- não depende desta migração.

update public.configuracoes
set preferencias = preferencias - 'chaveIa'
where preferencias ? 'chaveIa';

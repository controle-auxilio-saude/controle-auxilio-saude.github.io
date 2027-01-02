# Registro de decisões

Decisões tomadas durante o desenvolvimento onde o pedido não fixava a resposta ou as fontes deixavam margem. Cada item traz o motivo e como desfazer. Itens marcados **[REVISAR]** pedem confirmação do responsável pelo projeto.

## Etapa 1 — Estrutura e fontes

**D-001 — Fontes em `docs/fontes/`.** Os documentos estavam em `fontes-auxilio-saude-pf/` e foram movidos (sem alteração de conteúdo) para `docs/fontes/`, como o pedido exige. É a única cópia no repositório, para não haver duas "fontes de verdade".

**D-002 — Hierarquia das fontes.** Peso 1: IN 334/2026 (com a IN 345/2026). Peso 2: Matriz e FAQ. Peso 3: Parecer 988/2026 (opinativo), Guia Ilustrado, Guia de Glosa, Comunicado de Fases, Boletos PF Saúde. Peso 4: resumo jornalístico. Onde a IN tem dois parágrafos com o mesmo número (art. 10, §§ 1º e 2º; art. 12, p.ú.), o código usa só a redação "(Redação dada pela IN 345)".

**D-003 — Identidade visual neutra.** Ícone próprio (carteira com cruz), verde-azulado `#0f766e` com cinza (slate), fonte Inter. Nenhum símbolo, sigla em destaque ou cor institucional. Os textos fixos ficam em `src/domain/avisos.ts`.

**D-004 — Limite mensal e data inicial como padrões editáveis.** A IN não traz valor (art. 10, *caput*: o valor é fixado em ato do DG). O valor R$ 1.300,00, a Portaria DG/PF 19.092/2026 e a data de 06/04/2026 aparecem só no resumo jornalístico (peso 4). Esses valores são o padrão inicial das Configurações, sempre com o aviso de origem.

**D-005 — Inciso do art. 7º por linha da Matriz.** A Matriz não indica inciso. O app usa o agrupamento do pedido e, na Atividade física, separa por linha: programas coletivos (Wellhub/TotalPass/Gympass) = inciso IV, porque o texto do IV trata de "programas ou planos coletivos de bem-estar"; academias, atividade física, pilates e personal = inciso III. O teste confere literalmente as 5 colunas de cada uma das 42 linhas contra `docs/fontes/matriz-comprovacao-documental.md`.

**D-006 — Despesa no exterior é um modificador.** (Mantida: o responsável pediu para seguir com todos os itens sem revisão adicional.) O pedido diz que a linha "exterior" se aplica "sobre qualquer categoria". A despesa fica na categoria real (ex.: Consultas) e ganha a marcação "no exterior". Essa marcação acrescenta ao checklist os requisitos da linha de exterior e a divergência do câmbio. Nos gráficos, a despesa conta na categoria real, e "Exterior" vira filtro. A categoria "Exterior" continua disponível para quem não quiser classificar a despesa em outra categoria. Alternativa: mostrar "Exterior" como fatia própria do gráfico.

**D-007 — Divergências entre fontes não são resolvidas pelo app.** As três divergências que a própria Matriz aponta (comprovante de vacinação, armação só com lentes, câmbio BCB) aparecem no checklist como "recomendado", com as fontes, e nunca como "exigido".

**D-008 — Lint com oxlint.** O template atual do Vite traz oxlint em vez de ESLint. Ele foi mantido porque é mais rápido e cumpre o papel de "lint" no CI.

**D-009 — O pacote "SKILLS BÁSICAS - cópia" fica fora do repositório** (`.gitignore`), porque é material de trabalho do usuário e não faz parte do app.

## Decisões antecipadas para as próximas etapas

**D-010 — GitHub Pages.** O `base` do Vite vem da variável `VITE_BASE` (no workflow: `/<repositorio>/`), as rotas usam `HashRouter` e o workflow copia `index.html` para `404.html`. Repositório: `controle-auxilio-saude/controle-auxilio-saude.github.io` (organização própria, para o endereço não ter o nome da conta pessoal). Como o repositório se chama `<organização>.github.io`, o site fica na raiz: https://controle-auxilio-saude.github.io/ (o workflow usa `VITE_BASE=/`).

**D-011 — Cadastro sem confirmação por e-mail (decisão do responsável, 30/11/2026).** Substitui o item 2 do pedido original. O cadastro pede nome, e-mail, senha, confirmação da senha e o consentimento LGPD, e a conta fica ativa na hora: não há código de 6 dígitos nem tela "Confirme seu e-mail". O usuário entra direto no app e vê o assistente de primeiro uso. No Supabase: `[auth.email] enable_confirmations = false`. Continuam valendo as regras da senha (mínimo de 8 caracteres, com letra e número, e indicador de força), o limite de tentativas de login, as mensagens que não revelam se um e-mail está cadastrado, a renovação automática da sessão e o "Sair". **Consequência:** o app não verifica se o e-mail pertence a quem se cadastrou. Um e-mail digitado errado impede a recuperação da senha.

**D-011a — "Esqueci a senha" continua por e-mail.** É o único meio de recuperar uma conta sem confirmação. O e-mail leva o código de recuperação (`verifyOtp({ type: 'recovery' })`) e abre a tela de nova senha. Por isso o SMTP próprio continua necessário em produção, só para esse e-mail. Os testes E2E cobrem cadastro → login → recuperação de senha, e o e-mail de recuperação é capturado pelo Inbucket.

**D-012 — Anexos.** O pedido fala em Storage (seção 1) e em "arquivos guardados localmente" (seção 3). O app faz as duas coisas: guarda o anexo no IndexedDB (Dexie) para uso offline e sincroniza com o bucket privado `anexos/<user_id>/...` quando há conexão.

**D-013 — IRPF.** Nenhum código da Receita é fixado. Os códigos ficam em `src/domain/irpf.ts` como tabela configurável, com o aviso de conferência e a marcação "verificar" nos casos duvidosos.

## Etapas 2 a 9

**D-014 — Limite do mês com troca no meio do mês.** Cada mês usa o limite de maior data de início já em vigor no **último dia** do mês (IN 334/2026, art. 10, §§ 1º e 2º). Um ato que comece em 06/04 vale para abril inteiro. Antes do primeiro limite cadastrado, o limite é zero e o app avisa. **[REVISAR]** se preferir a regra "vigente no 1º dia do mês".

**D-015 — Limite adicional do bimestre (revista em D-033).** O adicional (art. 10, §§ 4º a 7º) é tratado como um saldo único por ano. Ele cobre só o excedente de novembro e depois o de dezembro, sem alterar o limite mensal (§ 7º). A IN não detalha como o adicional se distribui entre os meses e condiciona o uso a "despesas homologadas até a data fixada" (§ 6º), uma data que não consta nas fontes. **[REVISAR]** se houver ato com outra regra.

**D-016 — Templates de e-mail exigem SMTP próprio.** No plano gratuito, o Supabase recusa templates personalizados com o SMTP padrão. Os templates em português estão prontos em `supabase/templates/`, mas desativados no `config.jsonc` até o SMTP ser configurado (README, passo 2.3). Até lá, a recuperação de senha chega com o **link** padrão, e o app trata os dois casos: código digitado e link (PKCE + evento `PASSWORD_RECOVERY`).

**D-017 — Permissões explícitas no Postgres.** O projeto Supabase novo não concede privilégios automáticos às tabelas. As migrations concedem `authenticated` (filtrado pela RLS) e `service_role` (testes/admin). `anon` não tem acesso a nenhuma tabela.

**D-018 — Sincronização offline (revista em D-027).** O Dexie guarda um banco por usuário, apagado no "Sair". As alterações ficam marcadas (`_dirty`) e sobem por upsert. O pull usa `updated_at`, definido pelo servidor. Em conflito, a alteração local pendente vence até ser enviada. A exclusão é lógica (`deleted`), para sincronizar entre aparelhos.

**D-019 — Classificação e "não consta".** A busca usa MiniSearch com radical de 5 letras e peso por fonte (IN > FAQ/Matriz > guias > resumo). A resposta só "consta" se algum trecho bem colocado contém pelo menos 2/3 dos termos principais da pergunta. Termos genéricos do tema ("reembolso", "auxílio"…) não contam.

**D-020 — Dedutibilidade do IRPF.** Todas as categorias começam como "verificar" e sem código, porque as fontes não tratam de IRPF. Medicamentos, atividade física e óculos levam a observação "dedutibilidade duvidosa", como o pedido indica.

**D-021 — Recuperação de senha nos testes E2E.** Sem Docker não há Inbucket local. O teste intercepta o envio do e-mail e obtém o código com `auth.admin.generateLink`, que equivale a ler o código no e-mail.

**D-022 — Modo IA.** Usa o SDK oficial `@anthropic-ai/sdk` no navegador, com a chave do usuário e o modelo padrão `claude-opus-5-5`, configurável. Liga o fallback de recusa do lado do servidor (`fallbacks: "default"`) e esforço `low`. O prompt de sistema obriga a responder só com os trechos, citar a fonte e dizer "Não consta nos documentos carregados.".

**D-023 — Desempenho.** Todas as telas são carregadas sob demanda, e o banco local e a sincronização só depois do login. O pacote inicial ficou em cerca de 150 KB gzip. Lighthouse no celular: desempenho 92, acessibilidade 100, boas práticas 100.

**D-024 — Capacitor/Tauri não feitos.** É a etapa opcional. O PWA cobre a instalação no Android, no iPhone e no computador.

**D-025 — Dependências de build com alertas moderados.** O `npm audit` aponta alertas moderados em dependências de build do `vite-plugin-pwa` (workbox/minimatch). Eles não vão para o site publicado, e a correção sugerida rebaixaria o plugin para uma versão incompatível.

**D-026 — Valores recebidos.** Tabela `recebimentos` (data, valor, forma: contracheque, TED, ordem bancária ou outro; mês de referência e observações opcionais), com RLS como as demais. As formas são controle pessoal do usuário e não vêm das normas. O total recebido no relatório de IR usa esses registros pela data do recebimento. Sem nenhum registro, usa o "valor reembolsado" das despesas.

**D-027 — Vários aparelhos na mesma conta.** Corrigido o erro em que o segundo aparelho não mostrava os dados: ele criava configurações padrão locais, o envio esbarrava na regra de um registro por usuário e a sincronização inteira parava. Agora:
1. A sincronização **baixa primeiro** e depois envia. A falha numa tabela não bloqueia as outras.
2. Os padrões criados pelo aparelho (titular, configurações, limite inicial) levam a marca `_padrao` e são descartados quando a nuvem traz o registro equivalente de outro aparelho. No envio, se a nuvem já tiver o titular ou as configurações, o aparelho adota o da nuvem.
3. O download rebusca os últimos 5 minutos, para não perder gravações simultâneas de outro aparelho.
4. O app sincroniza ao abrir, a cada minuto, ao voltar ao foco e pelo botão "Sincronizar agora" (Mais).
5. Em conflito de edição do mesmo registro em dois aparelhos, vale a última alteração enviada.
6. Todas as telas são pré-carregadas após o login e o service worker controla o app já no primeiro acesso, então o app funciona sem internet. Se uma tela não carregar, aparece "Recarregar" em vez de tela em branco.
O teste E2E "mesma conta em dois aparelhos" reproduz o caso e falhava na versão anterior.

**D-028 — "De quem é?" e Recebidos na navegação (pedido do responsável).** O item "Recebidos" fica na navegação principal logo depois de "Lançar" (barra inferior no celular, menu lateral no computador). Ao lançar, a escolha do beneficiário tem sempre Titular, Filho, Filha, Esposa, Mãe e Pai. Escolher um parentesco ainda não cadastrado cria o dependente com o tipo legal correspondente (IN 334/2026, art. 5º, II: filho/filha → alínea c; esposa → alínea a; mãe/pai → alínea e). As escolhas seguintes reaproveitam esse dependente. O parentesco fica numa coluna própria (`dependentes.parentesco`), separada do enquadramento legal (`tipo`).

**D-029 — Opção "excedente acumula no ano" (pedido do responsável, 02/12/2026).** Em Configurações, desligada por padrão. Ligada, o que passa do limite num mês vira saldo para os meses seguintes do **mesmo ano**: em cada mês, reembolsável = mín(saldo anterior + gasto do mês, limite vigente do mês). Só o excedente passa; a **sobra do limite** (quando o gasto fica abaixo dele) não passa para o mês seguinte, confirmado pelo responsável. O limite adicional de nov/dez abate o saldo, e o que sobrar em 31/12 é perdido. A IN 334/2026, art. 10, § 8º, diz que o excedente "não gera crédito, saldo acumulado nem direito à transferência de valores para exercício financeiro subsequente". Por isso a opção mostra sempre esse aviso e começa desligada. O responsável informou que na prática o excedente acumula dentro do ano. A opção foi ligada na conta do responsável.

**D-030 — Autenticação endurecida (auditoria de segurança, Lote 3).**
- Senha: mínimo de 10 caracteres, com letra minúscula, letra maiúscula e número (`lower_upper_letters_digits`). O app (`src/features/auth/senha.ts`) e o Supabase usam a mesma regra.
- A troca de senha pede a senha atual e reautentica antes. Com `secure_password_change`, o Supabase também passa a exigir login recente.
- Confirmação de e-mail: ligada no `config.jsonc` (ambiente local). O app ganhou a tela "Confirme seu e-mail" (código, reenvio a cada 60 s, trocar e-mail), e o login de conta não confirmada leva a ela. **Revê a D-011** (cadastro sem confirmação), mas só vale em produção depois de configurado o SMTP próprio, conforme `docs/ROTEIRO-PRODUCAO-AUTH.md`. Sem SMTP, o e-mail padrão só chega a membros da equipe do projeto e novos cadastros ficariam travados.

**D-031 — Política de Privacidade e consentimento (auditoria, Lote 4; textos em REVISÃO JURÍDICA).** Rota `#/privacidade`, acessível sem login, com link no rodapé de todas as telas e no cadastro. O cadastro tem dois consentimentos obrigatórios e destacados: (1) dados pessoais e de saúde, inclusive de dependentes menores (LGPD, arts. 11, I, e 14, § 1º); (2) transferência internacional, porque o Supabase fica nos EUA (art. 33, VIII). A versão aceita fica em `user_metadata.versao_politica`. Quem tem conta anterior vê a tela de novo aceite e, enquanto não aceitar, só acessa a política, o backup e a exclusão da conta. Contato: e-mail do responsável (autorizado por ele). Detalhes em `docs/REVISAO-JURIDICA.md`.

**D-032 — CPF, CNPJ e data de nascimento que não existem são recusados.** Pedido do responsável. A validação usa os dígitos verificadores da Receita Federal, recusa sequências repetidas (ex.: 111.111.111-11) e aplica máscara de digitação (`src/domain/documentos.ts`). A data de nascimento precisa existir no calendário, não pode ser futura nem anterior a 1900. Vale para o titular (CPF e CNPJs vinculados), os dependentes e o prestador (CPF ou CNPJ), no formulário e no lote. Na importação, o documento inválido é descartado e a linha mostra o aviso, mas a despesa entra. Os dados de demonstração e o modelo de planilha deixaram de usar números inválidos. É uma checagem de **formato**: não confirma se o CPF está ativo na Receita. Avaliada e **descartada pelo responsável** (03/12/2026) a consulta à Receita: a via oficial é a API paga do Serpro, com contrato, o que exigiria servidor próprio e menção na Política de Privacidade. A automação do site da Receita não é aceitável.

**D-033 — Verba extra da PF cobre o excedente do ano todo (pedido do responsável, 08/12/2026).** Revê a D-015. O limite adicional (IN 334/2026, art. 10, §§ 4º a 7º) passa a se chamar "Verba extra da PF" e é informado na página de Início (botão "Aumentar limite"), além de Configurações. A IN diz que ele é autorizado no último bimestre, mas não restringe o uso a despesas de novembro e dezembro: o § 6º fala em "despesas homologadas até a data fixada anualmente [...] no mesmo exercício financeiro". O responsável escolheu que a verba cubra o excedente de qualquer mês do ano. Regra: no modo padrão, cobre o excedente de janeiro a dezembro, nessa ordem; no modo "acumula no ano" (D-029), cobre o saldo que sobra em dezembro, porque antes disso o excedente ainda passa para os meses seguintes. O limite mensal não muda (§ 7º) e a verba não passa para o ano seguinte. **[REVISAR]** se o ato que liberar a verba trouxer outra regra.

**D-034 — Solicitado e reembolsado ligados ao que foi lançado e recebido (pedido do responsável, 08/12/2026).** Antes, os relatórios somavam só os campos "valor solicitado" e "valor reembolsado" digitados no formulário completo de cada despesa, que o lançamento rápido não preenche. Agora:
- **Solicitado:** o valor solicitado informado na despesa; se não foi informado, o valor pago. Despesa cancelada não conta.
- **Reembolsado:** a soma da tela Recebidos, pelo "mês de referência" de cada recebimento ou, sem ele, pelo mês em que o dinheiro caiu. Se não houver recebimento no período, vale o informado nas despesas.
- Com filtro de beneficiário, categoria, situação ou prestador, o painel usa só o informado nas despesas, porque um recebimento não é ligado a despesas específicas. A tela explica isso.

**D-035 — Vários titulares na mesma conta e a visão "Família" (pedido do responsável, 29/12/2026).** O responsável quer lançar também as despesas da esposa, que tem o próprio auxílio, e ver o total do casal. Decisões dele:
- **Mesma conta:** a esposa entra com o mesmo e-mail e senha. Os titulares ficam na tabela `titulares` (deixou de ser um por conta), com `nome` editável e `ordem` (0 = principal).
- **Cada titular tem as próprias despesas, recebimentos e verba extra**, e o próprio teto mensal. O histórico de limites continua um só, porque o ato do DG vale para todos os titulares. A Família soma os resumos calculados por titular (não junta os gastos num limite só).
- **Dependentes compartilhados** entre os titulares.
- **"Família" só para ver totais:** todo lançamento é de um titular, porque o reembolso é pedido por um titular. O nome "Família" é editável.
- `titular_id` em despesas, recebimentos e limites_adicionais; **null = titular principal**, para os dados antigos e para versões antigas do app. Sem chave estrangeira de propósito: um aparelho novo pode criar um titular padrão offline, que é descartado quando a nuvem já tem titular (os registros ligados a ele passam ao principal). Id desconhecido também é tratado como principal.
- A pessoa escolhida (Diogo, Gleice ou Família) fica guardada no aparelho e vale para Início, Mês, Recebidos, Relatórios, Exportações e Glosas. Os seletores só aparecem com dois ou mais titulares, então quem tem um titular só não vê mudança.
- Relatório de IR: sempre de um titular, com o CPF dele.
- **Atualização de aparelhos:** a versão anterior apagava o titular principal da cópia local ao receber o segundo titular. O banco local (Dexie v3) descarta o cursor de `titulares`, e a sincronização seguinte baixa todos de novo. Verificado com a versão publicada até então atualizando para esta.

**D-036 — Cartão "Falta a receber" e explicações nos cartões do Início (pedido do responsável, 29/12/2026).** O Início ganhou um quinto cartão, "Falta a receber" = Reembolsável − Recebido (nunca negativo; o que passou do limite fica de fora), para o titular escolhido ou a Família, visível para todos os usuários. "Saldo a reembolsar" (ou "Excedente") continua sendo o que passou do limite. Cada cartão tem um botão "i" com a explicação, que abre com o mouse, o toque ou o teclado.

**D-037 — Limite mensal alterável pelo usuário (pedido do responsável, 01/01/2027).** Na página do mês, "Alterar limite" grava um valor para um titular, "só neste mês" ou "deste mês em diante" (tabela `limites`: `titular_id`, null = todos; `so_mes`). Ordem: o valor só do mês vence; depois, o que começa no mês mais recente; no mesmo mês, o do titular vence o geral. "Voltar ao valor anterior" exclui a alteração. O histórico geral continua em Configurações. A tela avisa que o limite oficial é o fixado pela PF.

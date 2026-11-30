# Registro de decisões

Decisões tomadas durante o desenvolvimento onde o pedido não fixava a resposta ou as fontes deixavam margem. Cada item traz o motivo e como desfazer. Itens marcados **[REVISAR]** pedem confirmação do responsável pelo projeto.

## Etapa 1 — Estrutura e fontes

**D-001 — Fontes em `docs/fontes/`.** Os documentos estavam em `fontes-auxilio-saude-pf/` e foram movidos (sem alteração de conteúdo) para `docs/fontes/`, como o pedido exige. É a única cópia no repositório, para não haver duas "fontes de verdade".

**D-002 — Hierarquia das fontes.** Peso 1: IN 334/2026 (com a IN 345/2026). Peso 2: Matriz e FAQ. Peso 3: Parecer 988/2026 (opinativo), Guia Ilustrado, Guia de Glosa, Comunicado de Fases, Boletos PF Saúde. Peso 4: resumo jornalístico. Onde a IN tem dois parágrafos com o mesmo número (art. 10, §§ 1º e 2º; art. 12, p.ú.), o código usa só a redação "(Redação dada pela IN 345)".

**D-003 — Identidade visual neutra.** Ícone próprio (carteira com cruz), verde-azulado `#0f766e` com cinza (slate), fonte Inter. Nenhum símbolo, sigla em destaque ou cor institucional. Os textos fixos ficam em `src/domain/avisos.ts`.

**D-004 — Limite mensal e data inicial como padrões editáveis.** A IN não traz valor (art. 10, *caput*: o valor é fixado em ato do DG). O valor R$ 1.300,00, a Portaria DG/PF 19.092/2026 e a data de 06/04/2026 aparecem só no resumo jornalístico (peso 4). Esses valores são o padrão inicial das Configurações, sempre com o aviso de origem.

**D-005 — Inciso do art. 7º por linha da Matriz.** A Matriz não indica inciso. O app usa o agrupamento do pedido e, na Atividade física, separa por linha: programas coletivos (Wellhub/TotalPass/Gympass) = inciso IV, porque o texto do IV trata de "programas ou planos coletivos de bem-estar"; academias, atividade física, pilates e personal = inciso III. O teste confere literalmente as 5 colunas de cada uma das 42 linhas contra `docs/fontes/matriz-comprovacao-documental.md`.

**D-006 — Despesa no exterior é um modificador. [REVISAR]** O pedido diz que a linha "exterior" se aplica "sobre qualquer categoria". A despesa fica na categoria real (ex.: Consultas) e ganha a marcação "no exterior". Essa marcação acrescenta ao checklist os requisitos da linha de exterior e a divergência do câmbio. Nos gráficos, a despesa conta na categoria real, e "Exterior" vira filtro. A categoria "Exterior" continua disponível para quem não quiser classificar a despesa em outra categoria. Alternativa: mostrar "Exterior" como fatia própria do gráfico.

**D-007 — Divergências entre fontes não são resolvidas pelo app.** As três divergências que a própria Matriz aponta (comprovante de vacinação, armação só com lentes, câmbio BCB) aparecem no checklist como "recomendado", com as fontes, e nunca como "exigido".

**D-008 — Lint com oxlint.** O template atual do Vite traz oxlint em vez de ESLint. Ele foi mantido porque é mais rápido e cumpre o papel de "lint" no CI.

**D-009 — O pacote "SKILLS BÁSICAS - cópia" fica fora do repositório** (`.gitignore`), porque é material de trabalho do usuário e não faz parte do app.

## Decisões antecipadas para as próximas etapas

**D-010 — GitHub Pages.** O `base` do Vite vem da variável `VITE_BASE` (no workflow: `/<repositorio>/`), e as rotas usam `HashRouter`.

**D-011 — Confirmação por código (Supabase Auth).** `signUp` com e-mail e senha cria a conta com o e-mail não confirmado (a conta "pendente"). O template de confirmação usa `{{ .Token }}` (6 dígitos) e a confirmação é feita por `verifyOtp({ type: 'signup' })`. Em `config.toml`: `otp_length = 6`, `otp_expiry = 600` (10 min) e `max_frequency = "60s"` (o reenvio só é liberado após 60 s, regra aplicada pelo servidor). **Limitação:** o Supabase não conta tentativas por código. A regra das 5 tentativas é aplicada na interface; no servidor, vale o limite de verificações por IP do Supabase. Isso será documentado no README.

**D-012 — Anexos.** O pedido fala em Storage (seção 1) e em "arquivos guardados localmente" (seção 3). O app faz as duas coisas: guarda o anexo no IndexedDB (Dexie) para uso offline e sincroniza com o bucket privado `anexos/<user_id>/...` quando há conexão.

**D-013 — IRPF.** Nenhum código da Receita é fixado. Os códigos ficam em `src/domain/irpf.ts` como tabela configurável, com o aviso de conferência e a marcação "verificar" nos casos duvidosos.

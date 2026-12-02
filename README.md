# Controle de Despesas do Auxílio Saúde

> **Site:** https://controle-auxilio-saude.github.io/
>
> **Aplicativo independente, sem vínculo com a Polícia Federal ou com órgãos do Governo. Não substitui o portal oficial de reembolso. As informações têm como base normas públicas e devem ser conferidas nas fontes oficiais.**

Aplicativo pessoal para o servidor controlar os gastos com saúde e os reembolsos do auxílio-saúde e para tirar dúvidas sobre o benefício. Ele funciona no celular e no computador, pode ser instalado como aplicativo e também funciona sem internet.

O app **não envia pedidos ao portal oficial nem se conecta a ele**. Serve para controle pessoal e para preparar a documentação.

## O que ele faz

| Área | Recursos |
|---|---|
| **Início** | Ano a ano, com os 12 meses. Cada mês mostra o total gasto, o limite vigente, o valor reembolsável (o menor entre gasto e limite) e o excedente, que não acumula para os meses seguintes (IN 334/2026, art. 10, §§ 3º e 8º). Também mostra o limite adicional de nov/dez, o gráfico anual e a tabela anual em Excel, PDF ou Word. |
| **Lançar** | Lançamento rápido em 3 toques (valor → categoria → data). O formulário completo traz o checklist de documentos da Matriz, avisos com a regra citada, despesa no exterior, foto da nota e o texto do campo Observação do portal. Também há lançamento em lote. |
| **Gráficos** | Totais, taxa de glosa, gasto por categoria, gasto mensal por categoria, solicitado × limite, gasto por beneficiário, situação das despesas e os 10 maiores prestadores. Um toque abre a lista filtrada. |
| **Dúvidas** | Busca nas normas de `docs/fontes/`, sempre com a fonte e o botão "ver no documento". Tem perguntas prontas, avisos fixos e um modo IA opcional. |
| **Mais** | **Valores recebidos** (valor, data, contracheque/TED/ordem bancária), titular e dependentes, importação (Excel, CSV ou Word), exportações e relatório de IR, ZIP de comprovantes, glosas e recurso em PDF, configurações, backup, perfil e exclusão da conta. |

---

## 1. Rodar no seu computador

Você precisa do [Node.js 22](https://nodejs.org) ou mais novo.

```bash
npm install
cp .env.example .env        # depois preencha a URL e a chave pública do Supabase (passo 2)
npm run dev                 # abre em http://localhost:5173
```

Comandos úteis:

| Comando | O que faz |
|---|---|
| `npm run dev` | App em modo de desenvolvimento |
| `npm test` | Testes das regras de negócio (Vitest) |
| `npm run test:rls` | Testa no Supabase real se um usuário enxerga dados de outro (precisa do `.env.test`) |
| `npm run e2e` | Testes de ponta a ponta (Playwright) em celular, tablet e computador. Com `E2E_BASE_URL=https://…` rodam contra o site publicado |
| `npm run build` | Gera o site final em `dist/` |
| `npm run indice` | Regera o índice de busca das normas (roda sozinho antes de `dev`, `build` e `test`) |

---

## 2. Supabase (login, banco de dados e anexos)

O Supabase cuida do login, do banco Postgres e dos arquivos anexados. Cada usuário vê **somente os próprios dados**: todas as tabelas e o bucket `anexos` têm Row Level Security (RLS).

### 2.1 Criar o projeto
1. Crie uma conta em [supabase.com](https://supabase.com) e clique em **New project**.
2. Em **Project Settings → API Keys**, copie a **URL do projeto** e a chave **publishable** (ou **anon**). Coloque as duas no `.env`:
   ```
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   A chave **secret/service_role nunca** vai no `.env` do app nem no GitHub Pages.

### 2.2 Criar as tabelas e as políticas
Instale o [Supabase CLI](https://supabase.com/docs/guides/cli) e rode:
```bash
supabase login
supabase link --project-ref SEU-PROJECT-REF
supabase db push --remote          # aplica supabase/migrations (tabelas, RLS, bucket privado)
supabase config push --remote      # aplica supabase/config.jsonc (regras de senha, URLs, etc.)
```

Como o login está configurado:
- **Cadastro sem confirmação por e-mail**: nome, e-mail, senha e consentimento LGPD. A conta fica ativa na hora (decisão D-011 em `docs/DECISOES.md`).
- Senha com mínimo de 8 caracteres, com letra e número. O Supabase também exige isso no servidor.
- **Esqueci a senha**: envia um e-mail de recuperação.
- **URLs**: em **Authentication → URL Configuration**, cadastre a URL do GitHub Pages como **Site URL** e **Redirect URL**, mais `http://localhost:5173` para testes. O arquivo `supabase/config.jsonc` já faz isso no `config push`; troque o endereço se o seu usuário ou repositório for outro.

### 2.3 E-mail próprio (SMTP) — recomendado
O Supabase gratuito envia poucos e-mails por hora, só para membros da equipe do projeto, e não deixa personalizar o texto. Para o "Esqueci a senha" funcionar para qualquer pessoa, com o **código de 6 dígitos** e o texto em português:
1. Crie uma conta num provedor de e-mail transacional, por exemplo [Resend](https://resend.com) ou [Brevo](https://www.brevo.com), e valide o seu domínio de envio.
2. No Supabase, em **Authentication → Emails → SMTP Settings**, ative **Custom SMTP** e preencha host, porta (587), usuário, senha e remetente. Os exemplos do Resend são `smtp.resend.com` e o usuário `resend`.
3. Em `supabase/config.jsonc`, tire o comentário do bloco `"template"`. Os modelos estão em `supabase/templates/` (`recovery.html` e `email_change.html`): em português, com o nome do app, sem símbolo institucional e com o aviso de app independente. Depois rode `supabase config push --remote`.

Enquanto o SMTP próprio não for configurado, o e-mail padrão do Supabase traz um **link**, não um código. O app aceita os dois: o link abre o app direto na tela de nova senha.

### 2.4 Testes contra o Supabase
Os testes de RLS e os testes E2E criam usuários temporários (`e2e-…@example.com` e `rls-…@example.com`) e os apagam no final. Para isso eles precisam da chave **secret/service_role** num arquivo `.env.test`, que fica fora do Git:
```
SUPABASE_SERVICE_ROLE_KEY=...
```
No teste de recuperação de senha, o envio do e-mail é interceptado e o código é obtido pela API administrativa do Supabase (`generateLink`). Isso equivale a ler o código no e-mail sem depender de caixa postal. Com o Supabase local (`supabase start`, que exige Docker), dá para usar o capturador de e-mails Inbucket/Mailpit que já vem incluído.

---

## 3. Publicar no GitHub Pages (passo a passo)

1. **Crie o repositório** no GitHub e envie o código (`git push`). Nunca comite `.env`, `.env.test`, chaves ou dados reais; o `.gitignore` já bloqueia esses arquivos.
2. **Ative o Pages**: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Cadastre os Secrets**: **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (a chave publishable/anon)
4. A cada `push` na branch `main`, o workflow `.github/workflows/deploy.yml` roda o lint, os testes e o build e publica o site em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`, ou na raiz `https://NOME.github.io/` se o repositório se chamar `NOME.github.io` (é o caso deste projeto, numa organização própria). O caminho base vem do nome do repositório, e as rotas usam `HashRouter` (`/#/…`), então funcionam no Pages.
5. No Supabase, cadastre esse endereço como **Site URL** e **Redirect URL** (passo 2.2).
6. O workflow `ci.yml` roda os testes em todo pull request. Para rodar também os testes de RLS e E2E no GitHub, crie a variável `RODAR_E2E=true` (aba *Variables*) e o secret `SUPABASE_SERVICE_ROLE_KEY`.

**Alternativa de 1 clique:** na [Vercel](https://vercel.com/new) ou na [Netlify](https://app.netlify.com/start), importe o repositório, use o comando de build `npm run build` e a pasta `dist`, e cadastre as duas variáveis `VITE_…`. Nesses serviços o site fica na raiz, então não é preciso definir `VITE_BASE`.

### Instalar como aplicativo
- **Android (Chrome):** menu ⋮ → **Instalar aplicativo** ou **Adicionar à tela inicial**.
- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.
- **Computador (Chrome/Edge):** ícone de instalação na barra de endereço → **Instalar aplicativo**.

Quando sai uma versão nova, o app mostra o aviso **"Nova versão disponível – Atualizar"**.

---

## 4. As fontes (docs/fontes) e o índice de busca

Toda regra, categoria, documento exigido e texto de ajuda vem dos arquivos em `docs/fontes/`:

| Peso | Documento |
|---|---|
| 1 | IN DG/PF nº 334/2026, alterada pela IN 345/2026 (nos §§ duplicados vale a redação da IN 345) |
| 2 | Matriz de Comprovação Documental; FAQ oficial |
| 3 | Parecer nº 988/2026/CONJUR-MJSP (opinativo); Guia Ilustrado; Guia de Glosa; Comunicado de Fases; Boletos PF Saúde |
| 4 | Resumo jornalístico da lei (fonte secundária) |

**Para atualizar as fontes:**
1. Substitua ou acrescente o arquivo `.md` em `docs/fontes/`. Se for um documento novo, cadastre título e peso em `src/knowledge/fontes.ts`.
2. Rode `npm run indice`. Ele regera `src/knowledge/indice.json`, e também roda sozinho antes do build.
3. Se a **Matriz** mudar, atualize `src/domain/categorias.ts`. O teste `categorias.test.ts` compara linha por linha com a Matriz e falha se algo divergir.
4. Rode `npm test`.

Quando a pergunta não está nas fontes, o tira-dúvidas responde: *"Isso não está nos documentos oficiais carregados. Consulte a DGP/PF ou a Central de Atendimento (0800 997 6800)."*

---

## 5. Privacidade e segurança (LGPD)

- Dados de saúde são dados sensíveis (LGPD, art. 11). O cadastro pede consentimento expresso.
- A conexão é só por HTTPS: GitHub Pages e Supabase. As chaves ficam fora do código (`.env`, com `.env.example` no repositório).
- RLS em todas as tabelas e no bucket `anexos`, que é privado e organizado por `user_id`. O teste `tests/rls/rls.test.ts` prova que um usuário não lê, não altera e não apaga dados de outro.
- O app não registra dados de saúde em logs. O cache offline (IndexedDB) é apagado ao **Sair**.
- A sessão expira após um tempo sem uso, configurável (padrão de 30 minutos).
- **Excluir minha conta e todos os dados**, com confirmação por senha, apaga os arquivos, as tabelas (em cascata) e o usuário.
- O backup e a restauração são feitos em `.json`. Os dados de demonstração são fictícios.
- **Modo IA (opcional, desligado):** usa a chave da API da Anthropic do próprio usuário e envia só a pergunta e os trechos das normas, nunca as despesas.

---

## 6. Estrutura

```
docs/fontes/           documentos oficiais e de apoio (fonte única de verdade)
docs/DECISOES.md       decisões de projeto
supabase/              migrations (tabelas, RLS, bucket), config.jsonc, templates de e-mail
src/domain/            regras puras e testadas (categorias, checklist, limites, validações, IR, painel)
src/data/              Dexie (offline), sincronização com o Supabase, backup, dados de demonstração
src/knowledge/         divisão em trechos, índice MiniSearch, avisos fixos, modo IA
src/lib/import/        leitura de xlsx/xls/csv (SheetJS) e docx (mammoth), mapeamento e classificação
src/lib/export/        xlsx, docx, pdf (jsPDF), csv, ZIP e PDF de recurso de glosa
src/features/*         telas
tests/rls, tests/e2e   testes de integração (Supabase) e de ponta a ponta (Playwright)
```

**Alternativa sem serviço de terceiros:** se a unidade não quiser usar o Supabase, o mesmo modelo de dados (`supabase/migrations`) pode rodar num back-end próprio em **Node.js (Fastify) + PostgreSQL + Prisma + Nodemailer (SMTP)**. Nesse caso, a autenticação (hash de senha com argon2/bcrypt, sessão com JWT e renovação), o controle de acesso por usuário (filtro por `user_id` em todas as rotas, ou as mesmas políticas RLS do Postgres com `SET app.user_id`) e o armazenamento dos anexos passam a ser responsabilidade desse servidor. No app, só o `src/lib/supabase.ts` e o `src/data/sync.ts` precisariam trocar de cliente. Essa alternativa está documentada, mas não foi implementada.

---

## 7. Limitações conhecidas

- **Excedente:** por padrão segue a IN 334/2026, art. 10, § 8º (não acumula). Em Configurações há a opção "excedente acumula para os meses seguintes do mesmo ano" (zera em 31/12), com aviso de que essa prática não consta nas fontes.
- **Valores que dependem de ato não incluído nas fontes** são padrões editáveis, com aviso de origem. É o caso do limite mensal (R$ 1.300,00), da data inicial (06/04/2026) e do limite adicional do bimestre. O limite e a data inicial aparecem só no resumo jornalístico.
- **IRPF:** as fontes não tratam de IRPF. Nenhum código de pagamento vem preenchido e tudo começa como "verificar". Confira no Programa IRPF e no Perguntas e Respostas da Receita Federal.
- **E-mail:** sem SMTP próprio, a recuperação de senha chega como link do Supabase, não como código, e só para membros da equipe do projeto (passo 2.3).
- **Sem confirmação de e-mail no cadastro** (D-011): o app não verifica se o e-mail é de quem se cadastrou. Um e-mail digitado errado impede a recuperação da senha.
- **Tira-dúvidas:** é uma busca por palavras, não "entende" a pergunta. Mostra os trechos com a fonte e diz "não consta" quando nenhum trecho cobre os termos principais. Confira sempre o documento.
- **Vários aparelhos:** a mesma conta pode ser usada no celular e no computador. As alterações sincronizam ao abrir o app, a cada minuto, ao voltar para ele e pelo botão **Mais → Sincronizar agora**. Se o mesmo registro for editado em dois aparelhos ao mesmo tempo, vale a última alteração enviada.
- **Arquivos anexados** ficam no Supabase Storage e no aparelho onde foram enviados. Em outro aparelho, são baixados quando abertos, o que exige conexão.
- **Lighthouse:** na versão 12 a categoria "PWA" deixou de existir. A instalação é verificada pelo teste `tests/e2e/pwa.spec.ts` (manifest, ícones 192/512/maskable, apple-touch-icon e service worker). No celular, o app tem desempenho 92, acessibilidade 100 e boas práticas 100.
- **APK Android (Capacitor) e instalador desktop (Tauri):** etapa opcional, **não feita**. O PWA já instala no Android, no iPhone e no computador.

Licença: [MIT](LICENSE).

# Roteiro — endurecer a autenticação no Supabase de PRODUÇÃO

Para fazer **manualmente** no painel do Supabase (https://supabase.com/dashboard), no projeto **"auxílio saúde"**.
Os nomes dos menus podem variar um pouco entre versões do painel; quando houver dúvida, use a busca do painel.

> **Ordem importa.** Faça o **Passo 1 (e-mail próprio)** antes do **Passo 3 (confirmação de e-mail)**.
> Sem SMTP próprio, o Supabase só envia e-mail para membros da equipe do projeto: ligar a confirmação
> antes disso **impede novos cadastros** (ninguém recebe o código).
>
> **Publique o código do branch `auditoria-seguranca` antes do Passo 3.** A tela "Confirme seu e-mail"
> só existe a partir dessa versão; a versão hoje no ar mostraria erro no cadastro.

---

## Passo 1 — E-mail próprio (SMTP)
1. Crie uma conta num provedor de e-mail transacional (ex.: Resend ou Brevo) e valide o domínio de envio.
2. Painel: **Authentication → Emails → SMTP Settings** → ative **Enable custom SMTP** e preencha host,
   porta (587), usuário, senha, e-mail e nome do remetente ("Controle de Despesas do Auxílio Saúde").
3. Painel: **Authentication → Emails → Templates**. Para cada modelo, cole o HTML do arquivo indicado
   (eles mostram o código de 6 dígitos, em português, com o aviso de app independente):

   | Modelo no painel | Assunto | Arquivo |
   |---|---|---|
   | Confirm signup | Seu código para confirmar o cadastro | `supabase/templates/confirmation.html` |
   | Reset password | Seu código para redefinir a senha | `supabase/templates/recovery.html` |
   | Change email address | Confirme seu novo e-mail | `supabase/templates/email_change.html` |

4. Teste: em "Esqueci a senha", peça o código para um e-mail seu e confira se chega.

**Para quem já tem conta:** nada muda; só passa a receber e-mails do novo remetente.

## Passo 2 — Regras de senha
Painel: **Authentication → Sign In / Providers → Email**:
- **Minimum password length:** `10`
- **Password requirements:** *Lowercase, uppercase letters and digits*
- **Secure password change:** ligado
- **Secure email change:** ligado (já é o padrão)
- **Prevent use of leaked passwords** (proteção contra senhas vazadas, consulta o HaveIBeenPwned):
  **disponível só no plano Pro ou superior**. Se o seu plano for o gratuito, a opção aparece bloqueada.

**Para quem já tem conta:**
- A senha atual continua funcionando, mesmo que tenha menos de 10 caracteres. A regra nova só vale
  quando a pessoa criar ou trocar a senha (cadastro, "Esqueci a senha", Meu perfil → Senha).
- Trocar a senha passa a exigir login recente. O app já pede a senha atual e reautentica antes.

## Passo 3 — Confirmação de e-mail (depois do Passo 1 e da publicação do app)
Painel: **Authentication → Sign In / Providers → Email** → ligue **Confirm email**.
- O app mostra a tela "Confirme seu e-mail" com o campo do código, "Reenviar código" (60 s) e "Trocar e-mail".
- Teste: crie uma conta com um e-mail seu, confirme com o código e entre.

**Para quem já tem conta:** nada muda. As contas criadas enquanto a confirmação estava desligada já
ficaram confirmadas automaticamente. Quem se cadastrar depois precisa digitar o código.

## Passo 4 — Limites de taxa do Auth
Painel: **Authentication → Rate Limits**. Valores sugeridos para um app pequeno:

| Limite | Sugestão | Observação |
|---|---|---|
| Sign-ups and sign-ins (por IP, a cada 5 min) | 30 (padrão) | Diminuir dificulta ataque de senha; aumentar ajuda quando muitos usam a mesma rede (ex.: Wi-Fi do trabalho). |
| Token verifications (códigos, por IP, a cada 5 min) | 30 (padrão) | Protege o código de 6 dígitos contra tentativas em massa. |
| Token refreshes (por IP, a cada 5 min) | 150 (padrão) | Renovação automática da sessão. |
| Emails sent (por hora) | 30 a 100 | **Só pode ser alterado com SMTP próprio** (Passo 1). |

O app também bloqueia o login por 60 s no aparelho depois de 5 tentativas erradas.

**Para quem já tem conta:** só percebe se errar muitas vezes seguidas ou se muitas pessoas da
mesma rede entrarem ao mesmo tempo (aparece "Muitas tentativas. Aguarde alguns minutos.").

## Passo 5 — MFA por aplicativo autenticador (TOTP)
Painel: **Authentication → Multi-Factor**. O TOTP está disponível no plano gratuito.

> **Atenção:** ligar o TOTP no painel **não tem efeito para os usuários enquanto o app não tiver as
> telas de cadastro e verificação do segundo fator** (ainda não existem). Recomendo deixar para um
> próximo lote, junto com essas telas. Até lá, pode ficar ligado sem prejuízo, ou desligado.

**Para quem já tem conta:** nenhuma mudança até o app oferecer o MFA (e, quando oferecer, será opcional).

## Passo 6 — URLs de redirecionamento
Painel: **Authentication → URL Configuration**:
- **Site URL:** `https://controle-auxilio-saude.github.io/`
- **Redirect URLs:** deixe **apenas** `https://controle-auxilio-saude.github.io/`
  (remova `http://localhost:5173`, `http://127.0.0.1:5173` e `http://localhost:4173`, que hoje estão
  cadastradas para testes; o desenvolvimento local usa o Supabase local, com o `config.jsonc`).

**Para quem já tem conta:** nada muda; os links de e-mail continuam abrindo o app publicado.

---

## Depois de concluir
- Me avise para eu publicar o app (merge do branch `auditoria-seguranca` no `main`) **antes** do Passo 3.
- Avise os usuários: "Senhas novas precisam ter 10+ caracteres, com maiúscula, minúscula e número.
  Novos cadastros passam a confirmar o e-mail com um código."
- **Não** rode `supabase config push --remote` com o `config.jsonc` atual: ele tem `localhost` nas URLs e
  valores do ambiente local. Se quiser usar o CLI, revise o arquivo antes (`supabase config diff --remote`).

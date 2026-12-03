import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo, Rodape } from '@/components/comum'
import { NOME_APP } from '@/domain/avisos'
import { CONTATO_PRIVACIDADE, DATA_POLITICA } from './textos'

/*
 * POLÍTICA DE PRIVACIDADE — REVISÃO JURÍDICA (todo o conteúdo desta página).
 * Baseada no que o código faz de fato (supabase/migrations, src/data, src/knowledge/ia.ts).
 * Ao mudar o conteúdo de forma relevante, atualize VERSAO_POLITICA em ./textos.ts.
 */

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <div className="grid gap-2 text-sm leading-relaxed">{children}</div>
    </section>
  )
}

export default function Politica({ autenticado = false }: { autenticado?: boolean }) {
  const email = <a className="font-medium text-primary underline underline-offset-4" href={`mailto:${CONTATO_PRIVACIDADE}`}>{CONTATO_PRIVACIDADE}</a>
  const conteudo = (
    <article className="mx-auto grid max-w-3xl gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold">Política de Privacidade</h1>
        <p className="text-sm text-muted-foreground">{NOME_APP} · versão de {DATA_POLITICA}</p>
      </header>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="1. Quem cuida dos seus dados">
        <p>
          Este aplicativo é <strong>gratuito, independente e não oficial</strong>. Ele foi feito por uma pessoa física e <strong>não tem vínculo com a Polícia Federal</strong> nem com qualquer órgão do Governo. Ele não envia pedidos ao portal oficial de reembolso nem se conecta a ele.
        </p>
        <p>O responsável pelos dados (controlador, na linguagem da LGPD) é o desenvolvedor do app. Contato para qualquer assunto de privacidade: {email}.</p>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="2. Quais dados o app guarda">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Conta:</strong> nome, e-mail, senha (guardada pelo provedor apenas de forma cifrada, como hash; nem o desenvolvedor tem acesso a ela) e a data em que você deu o consentimento.</li>
          <li><strong>Seus dados de titular (opcionais):</strong> matrícula, CPF, situação (ativo, inativo, cedido ou pensionista), se renunciou ao per capita e CNPJs de empresas suas ou de familiares.</li>
          <li><strong>Dependentes (opcionais):</strong> nome, CPF, data de nascimento, parentesco, tipo de dependente, se é pessoa com deficiência ou inválida e se é estudante. Podem ser crianças e adolescentes.</li>
          <li><strong>Despesas de saúde:</strong> data, valor, categoria (ex.: consulta, exame, medicamento, terapia), para quem foi a despesa, prestador (nome, CPF/CNPJ, registro profissional), número da nota, valores pedidos, reembolsados e glosados, situação, motivo de glosa, protocolo e observações. <strong>Essas informações podem revelar dados sobre a sua saúde e a dos seus dependentes (dados sensíveis).</strong></li>
          <li><strong>Anexos:</strong> fotos e PDFs que você enviar (notas, recibos, receitas, laudos). Também podem conter dados de saúde.</li>
          <li><strong>Valores recebidos:</strong> valor, data e forma de recebimento (contracheque, TED, ordem bancária).</li>
          <li><strong>Configurações:</strong> limites, datas, preferências (tema, tempo de sessão, modo IA ligado ou desligado) e modelos de importação de planilha.</li>
        </ul>
        <p>O app não usa cookies de publicidade nem ferramentas de rastreamento ou estatística de terceiros.</p>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="3. Para que os dados são usados">
        <p>Somente para que <strong>você</strong> controle as suas despesas com saúde e os reembolsos do auxílio-saúde: calcular limites e totais, montar gráficos, gerar relatórios (inclusive para o imposto de renda), preparar documentos e sincronizar seus dados entre os seus aparelhos.</p>
        <p>Os dados não são vendidos, não são usados para publicidade e não são compartilhados com o empregador nem com órgãos públicos.</p>
      </Secao>

      {/* REVISÃO JURÍDICA — base legal: art. 11, I (dados sensíveis) e art. 14, § 1º (crianças) */}
      <Secao titulo="4. Com base em quê (base legal)">
        <p>
          No <strong>consentimento específico e destacado</strong> que você dá no cadastro (Lei Geral de Proteção de Dados — LGPD, art. 11, I, para dados de saúde). Para os dados de crianças e adolescentes cadastrados como dependentes, no consentimento que você dá como pai, mãe ou responsável legal (LGPD, art. 14, § 1º).
        </p>
        <p>Você pode retirar o consentimento a qualquer momento, excluindo a conta (item 8). Sem o consentimento não é possível usar o app.</p>
      </Secao>

      {/* REVISÃO JURÍDICA — operador e transferência internacional (art. 33) */}
      <Secao titulo="5. Onde os dados ficam e quem os processa">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Supabase (operador):</strong> empresa que fornece o banco de dados, o login e o armazenamento de arquivos do app. Os servidores ficam nos <strong>Estados Unidos</strong>. Por isso há <strong>transferência internacional de dados</strong>, feita com o seu consentimento específico e em destaque, dado no cadastro (LGPD, art. 33, VIII). A conexão é sempre criptografada (HTTPS) e cada usuário só consegue acessar os próprios dados (regras de segurança no banco e no armazenamento).
          </li>
          <li><strong>GitHub Pages:</strong> serviço que entrega as páginas do app ao seu navegador. Como todo site, pode registrar dados técnicos de acesso (como o endereço IP) para funcionar e se proteger. Seus dados de despesas não passam por ele.</li>
          <li>
            <strong>Anthropic (somente se você ligar o modo IA):</strong> o modo IA do tira-dúvidas é <strong>opcional e vem desligado</strong>. Se você ligar, usando a sua própria chave da API, o app envia à Anthropic, nos Estados Unidos, apenas <strong>a pergunta digitada e trechos das normas</strong> encontrados pela busca — <strong>nunca</strong> as suas despesas, dependentes ou anexos. Esse envio segue os termos que você aceitou com a Anthropic ao criar a chave. A chave fica guardada só no seu aparelho.
          </li>
        </ul>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="6. O que fica guardado no seu aparelho">
        <p>Para funcionar sem internet, o app guarda uma cópia dos seus dados no próprio navegador (IndexedDB), além da sessão de login. Também guarda o tema escolhido e o controle de tentativas de login. A cópia local é apagada quando você toca em <strong>Sair</strong> ou exclui a conta. Em aparelho compartilhado, sempre saia ao terminar.</p>
        <p>Arquivos que você baixar (relatórios, planilhas, backup, ZIP de comprovantes) ficam no seu aparelho e sob a sua responsabilidade.</p>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="7. Por quanto tempo">
        <p>Enquanto a sua conta existir. Ao excluir a conta, os dados e os anexos são apagados do banco e do armazenamento na hora. Cópias de segurança e registros técnicos mantidos pelo provedor podem conservar informações por um período limitado, conforme as regras do próprio provedor, até serem descartados.</p>
      </Secao>

      {/* REVISÃO JURÍDICA — direitos do titular (art. 18) */}
      <Secao titulo="8. Seus direitos (LGPD, art. 18)">
        <p>Você pode, a qualquer momento:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Confirmar e acessar</strong> os seus dados: estão todos visíveis no app.</li>
          <li><strong>Corrigir</strong> dados: edite no próprio app.</li>
          <li><strong>Levar os seus dados (portabilidade):</strong> Mais → Configurações → Fazer backup (.json), ou as exportações em Excel, Word, PDF e CSV.</li>
          <li><strong>Eliminar</strong> os dados e <strong>revogar o consentimento:</strong> Mais → Meu perfil → Excluir minha conta e todos os dados.</li>
          <li>Pedir informações sobre com quem os dados são compartilhados (item 5), sobre a possibilidade de não consentir e as consequências (item 4), e pedir anonimização ou bloqueio de dados desnecessários.</li>
          <li>Reclamar à <strong>Autoridade Nacional de Proteção de Dados (ANPD)</strong>.</li>
        </ul>
        <p>Para qualquer pedido: {email}.</p>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="9. Segurança">
        <p>Medidas adotadas: conexão criptografada; senhas guardadas pelo provedor apenas como hash; cada usuário só acessa os próprios dados (regras de segurança no banco e no armazenamento de arquivos, que é privado); política de segurança de conteúdo no site; encerramento da sessão por inatividade. Nenhum sistema é totalmente imune a falhas; em caso de incidente de segurança que possa causar risco relevante, os usuários afetados serão comunicados.</p>
      </Secao>

      {/* REVISÃO JURÍDICA */}
      <Secao titulo="10. Mudanças nesta política">
        <p>Se esta política mudar de forma relevante, o app vai mostrar o novo texto e pedir o seu aceite antes de continuar.</p>
      </Secao>
    </article>
  )

  if (autenticado) return conteudo
  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <main className="mx-auto w-full max-w-3xl flex-1 p-4">
        <div className="mb-4 flex items-center gap-3">
          <Logo />
          <span className="font-semibold">{NOME_APP}</span>
        </div>
        <div className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5 sm:p-8">{conteudo}</div>
        <Link to="/cadastro" className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">Voltar ao cadastro</Link>
      </main>
      <Rodape />
    </div>
  )
}

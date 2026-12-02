import { ChevronRight, FileDown, FileUp, Gavel, HandCoins, Settings, Smartphone, UserRound, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { estadoSync, ouvirSync, sincronizar, ultimaSync } from '@/data/sync'
import { usePendentes } from '@/data/repositorio'
import { Cabecalho } from '@/components/comum'
import { NOME_APP } from '@/domain/avisos'

const ITENS = [
  { para: '/mais/recebimentos', rotulo: 'Valores recebidos', desc: 'Valor, data e forma (contracheque, TED, ordem bancária)', icone: HandCoins },
  { para: '/mais/beneficiarios', rotulo: 'Titular e dependentes', desc: 'Situação, matrícula, renúncia ao per capita e dependentes', icone: Users },
  { para: '/mais/importar', rotulo: 'Importar planilha ou Word', desc: 'Excel, CSV ou .docx, com classificação automática', icone: FileUp },
  { para: '/mais/exportar', rotulo: 'Exportações e relatório de IR', desc: 'Excel, PDF, Word, CSV e ZIP de comprovantes', icone: FileDown },
  { para: '/mais/glosas', rotulo: 'Glosas e recursos', desc: 'Despesas glosadas, fases e justificativa em PDF', icone: Gavel },
  { para: '/mais/configuracoes', rotulo: 'Configurações', desc: 'Limites, data inicial, IRPF, tema, IA, backup', icone: Settings },
  { para: '/mais/perfil', rotulo: 'Meu perfil', desc: 'Nome, e-mail, senha, sair e excluir conta', icone: UserRound },
]

function Sincronizacao() {
  const [estado, setEstado] = useState(estadoSync())
  const pendentes = usePendentes()
  useEffect(() => {
    const parar = ouvirSync(setEstado)
    return () => {
      parar()
    }
  }, [])
  const ultima = ultimaSync()
  return (
    <section aria-label="Sincronização" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-card p-3 text-sm ring-1 ring-foreground/5">
      <div className="min-w-0 flex-1">
        <p className="font-medium">Sincronização entre aparelhos</p>
        <p className="text-xs text-muted-foreground" role="status">
          {estado === 'sincronizando' ? 'Sincronizando…' : estado === 'offline' ? 'Sem internet: os dados ficam no aparelho e sobem quando a conexão voltar.' : estado === 'erro' ? 'Não foi possível sincronizar agora. Tente de novo.' : ultima ? `Última sincronização: ${ultima.toLocaleTimeString('pt-BR')}` : 'Aguardando a primeira sincronização.'}
          {pendentes > 0 && ` · ${pendentes} alteração(ões) aguardando envio`}
        </p>
      </div>
      <Button variant="outline" disabled={estado === 'sincronizando'} onClick={async () => {
        await sincronizar()
        if (estadoSync() === 'ocioso') toast.success('Dados sincronizados.')
        else toast.error('Não foi possível sincronizar agora.')
      }}>Sincronizar agora</Button>
    </section>
  )
}

export default function Mais() {
  return (
    <>
      <Cabecalho titulo="Mais" />
      <Sincronizacao />
      <ul className="grid gap-2">
        {ITENS.map(({ para, rotulo, desc, icone: I }) => (
          <li key={para}>
            <Link to={para} className="flex min-h-16 items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/5 hover:ring-primary/40">
              <I className="size-6 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block font-medium">{rotulo}</span><span className="block text-xs text-muted-foreground">{desc}</span></span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <section className="mt-6 rounded-2xl bg-card p-4 text-sm ring-1 ring-foreground/5">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><Smartphone className="size-5" aria-hidden /> Instalar como aplicativo</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Android (Chrome): menu ⋮ → <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
          <li>iPhone (Safari): botão Compartilhar → <strong>Adicionar à Tela de Início</strong>.</li>
          <li>Computador (Chrome/Edge): ícone de instalação na barra de endereço → <strong>Instalar aplicativo</strong>.</li>
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">{NOME_APP} · aplicativo independente e não oficial. Não envia pedidos ao portal oficial nem se conecta a ele.</p>
      </section>
    </>
  )
}

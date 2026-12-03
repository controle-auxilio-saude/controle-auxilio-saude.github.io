import { LogOut } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, Folha } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { apagarBancoLocal, banco } from '@/data/db'
import { usePerfil } from '@/data/repositorio'
import { comPrazo, SEM_RESPOSTA } from '@/lib/prazo'
import { supabase } from '@/lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { emailValido, validarSenha } from '../auth/senha'
import { CampoSenha } from '../auth/TelasAuth'

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-4 grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
      <h2 className="font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

/** Apaga todos os arquivos do usuário no bucket privado (anexos/<user_id>/...). */
async function apagarArquivos(uid: string) {
  const { data: pastas } = await supabase.storage.from('anexos').list(uid, { limit: 1000 })
  for (const p of pastas ?? []) {
    const { data: arqs } = await supabase.storage.from('anexos').list(`${uid}/${p.name}`, { limit: 1000 })
    if (arqs?.length) await supabase.storage.from('anexos').remove(arqs.map((a) => `${uid}/${p.name}/${a.name}`))
  }
}

export default function Perfil() {
  const perfil = usePerfil()
  const { sessao, sair } = useAuth()
  const [nome, setNome] = useState<string | null>(null)
  const [novoEmail, setNovoEmail] = useState('')
  const [codigoEmail, setCodigoEmail] = useState('')
  const [aguardandoCodigo, setAguardandoCodigo] = useState(false)
  const [senhaAtual, setSenhaAtual] = useState('')
  const [trocando, setTrocando] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [excluirAberto, setExcluirAberto] = useState(false)
  const [senhaExclusao, setSenhaExclusao] = useState('')
  const [excluindo, setExcluindo] = useState(false)
  const email = sessao?.user.email ?? ''

  async function salvarNome(e: FormEvent) {
    e.preventDefault()
    const { data, error } = await supabase.from('perfis').update({ nome: (nome ?? '').trim() }).eq('id', sessao!.user.id).select().single()
    if (error) return toast.error('Não foi possível salvar.')
    await banco().perfil.put(data)
    setNome(null)
    toast.success('Nome atualizado.')
  }

  async function pedirTrocaEmail(e: FormEvent) {
    e.preventDefault()
    if (!emailValido(novoEmail)) return toast.error('E-mail inválido.')
    const { error } = await supabase.auth.updateUser({ email: novoEmail.trim() }, { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` })
    if (error) return toast.error('Não foi possível pedir a troca de e-mail.')
    setAguardandoCodigo(true)
    toast.success('Enviamos um código (ou link) para o novo e-mail.')
  }

  async function confirmarEmail(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.verifyOtp({ email: novoEmail.trim(), token: codigoEmail, type: 'email_change' })
    if (error) return toast.error('Código inválido ou expirado.')
    setAguardandoCodigo(false)
    setNovoEmail('')
    setCodigoEmail('')
    toast.success('E-mail alterado.')
  }

  async function trocarSenha(e: FormEvent) {
    e.preventDefault()
    if (!senhaAtual) return toast.error('Informe a senha atual.')
    const erro = validarSenha(senha)
    if (erro) return toast.error(erro)
    if (senha !== confirma) return toast.error('As senhas não conferem.')
    setTrocando(true)
    // reautentica com a senha atual antes de trocar (igual à exclusão de conta)
    const login = await comPrazo(supabase.auth.signInWithPassword({ email, password: senhaAtual })).catch(() => ({ error: new Error(SEM_RESPOSTA) }))
    if (login.error) {
      setTrocando(false)
      // mensagem genérica: não diz se o problema foi a senha ou outra coisa
      return toast.error('Não foi possível confirmar a senha atual.')
    }
    const { error } = await supabase.auth.updateUser({ password: senha })
    setTrocando(false)
    if (error) return toast.error('Não foi possível alterar a senha. Confira as regras da nova senha.')
    setSenhaAtual('')
    setSenha('')
    setConfirma('')
    toast.success('Senha alterada.')
  }

  async function excluirConta(e: FormEvent) {
    e.preventDefault()
    setExcluindo(true)
    // confirmação por senha: reautentica antes de apagar
    const login = await supabase.auth.signInWithPassword({ email, password: senhaExclusao })
    if (login.error) {
      setExcluindo(false)
      return toast.error('Senha incorreta.')
    }
    try {
      await apagarArquivos(sessao!.user.id)
      const { error } = await supabase.rpc('excluir_minha_conta')
      if (error) throw error
      await apagarBancoLocal()
      await supabase.auth.signOut({ scope: 'local' })
      sessionStorage.setItem('motivoSaida', 'Sua conta e todos os dados foram excluídos.')
      window.location.reload()
    } catch {
      setExcluindo(false)
      toast.error('Não foi possível excluir a conta. Tente de novo com conexão.')
    }
  }

  return (
    <>
      <Cabecalho titulo="Meu perfil" voltar="/mais" />
      <Secao titulo="Nome">
        <form onSubmit={salvarNome} className="flex gap-2">
          <Input aria-label="Nome" value={nome ?? perfil?.nome ?? ''} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
          <Button type="submit" disabled={nome == null || !nome.trim()}>Salvar</Button>
        </form>
      </Secao>

      <Secao titulo="E-mail">
        <p className="text-sm">Atual: <strong>{email}</strong></p>
        {!aguardandoCodigo ? (
          <form onSubmit={pedirTrocaEmail} className="flex gap-2">
            <Input aria-label="Novo e-mail" type="email" inputMode="email" autoComplete="email" placeholder="Novo e-mail" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
            <Button type="submit" disabled={!novoEmail}>Trocar</Button>
          </form>
        ) : (
          <form onSubmit={confirmarEmail} className="grid gap-2">
            <Campo rotulo="Código de confirmação enviado ao novo e-mail">{(id) => <Input id={id} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigoEmail} onChange={(e) => setCodigoEmail(e.target.value.replace(/\D/g, ''))} />}</Campo>
            <div className="flex gap-2"><Button type="submit" disabled={codigoEmail.length !== 6}>Confirmar</Button><Button type="button" variant="ghost" onClick={() => setAguardandoCodigo(false)}>Cancelar</Button></div>
            <p className="text-xs text-muted-foreground">Se o e-mail trouxer um link em vez de código, basta abri-lo neste aparelho.</p>
          </form>
        )}
      </Secao>

      <Secao titulo="Senha">
        <form onSubmit={trocarSenha} className="grid gap-3">
          <Campo rotulo="Senha atual">{(id) => <CampoSenha id={id} valor={senhaAtual} aoMudar={setSenhaAtual} autoComplete="current-password" />}</Campo>
          <Campo rotulo="Nova senha" ajuda="Mínimo de 8 caracteres, com letra e número.">{(id) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="new-password" mostrarForca />}</Campo>
          <Campo rotulo="Confirme a nova senha">{(id) => <CampoSenha id={id} valor={confirma} aoMudar={setConfirma} autoComplete="new-password" />}</Campo>
          <Button type="submit" disabled={!senha || !senhaAtual || trocando}>{trocando ? 'Alterando…' : 'Alterar senha'}</Button>
        </form>
      </Secao>

      <Secao titulo="Sessão">
        <Button variant="outline" onClick={() => void sair()}><LogOut aria-hidden /> Sair</Button>
      </Secao>

      <Secao titulo="Excluir minha conta">
        <p className="text-sm">Apaga a conta, todas as despesas, dependentes, configurações e arquivos anexados. Não dá para desfazer (LGPD, direito de eliminação).</p>
        <Button variant="destructive" onClick={() => setExcluirAberto(true)}>Excluir minha conta e todos os dados</Button>
      </Secao>

      <Folha aberta={excluirAberto} aoFechar={() => setExcluirAberto(false)} titulo="Excluir conta" descricao="Confirme com a sua senha.">
        <form onSubmit={excluirConta} className="grid gap-3">
          <Aviso nivel="erro">Todos os seus dados serão apagados definitivamente. Faça um backup antes, se quiser.</Aviso>
          <Campo rotulo="Senha">{(id) => <CampoSenha id={id} valor={senhaExclusao} aoMudar={setSenhaExclusao} autoComplete="current-password" />}</Campo>
          <Button type="submit" variant="destructive" size="lg" disabled={!senhaExclusao || excluindo}>{excluindo ? 'Excluindo…' : 'Excluir definitivamente'}</Button>
        </form>
      </Folha>
    </>
  )
}

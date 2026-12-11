import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Campo, Logo, Rodape } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { AVISO_INDEPENDENTE, NOME_APP } from '@/domain/avisos'
import { comPrazo, SEM_RESPOSTA } from '@/lib/prazo'
import { supabase, supabaseConfigurado } from '@/lib/supabase'
import { useAuth } from './AuthProvider'
import { AJUDA_SENHA, emailValido, forcaSenha, validarSenha } from './senha'
import { TEXTO_CONSENTIMENTO_DADOS, TEXTO_CONSENTIMENTO_TRANSFERENCIA, VERSAO_POLITICA } from '../privacidade/textos'

const base = () => `${window.location.origin}${import.meta.env.BASE_URL}`

function Moldura({ titulo, children, rodapeExtra }: { titulo: string; children: ReactNode; rodapeExtra?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4">
        <div className="mb-6 flex items-center gap-3">
          <Logo />
          <p className="font-semibold leading-tight">{NOME_APP}</p>
        </div>
        <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-foreground/5 sm:p-6">
          <h1 className="mb-4 text-xl font-bold tracking-wide uppercase">{titulo}</h1>
          {!supabaseConfigurado && (
            <div className="mb-4">
              <Aviso nivel="erro">Supabase não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</Aviso>
            </div>
          )}
          {children}
        </div>
        {rodapeExtra}
      </main>
      <Rodape />
    </div>
  )
}

export function CampoSenha({ id, valor, aoMudar, autoComplete, mostrarForca }: { id: string; valor: string; aoMudar: (v: string) => void; autoComplete: string; mostrarForca?: boolean }) {
  const [ver, setVer] = useState(false)
  const f = forcaSenha(valor)
  return (
    <div className="grid gap-1.5">
      <div className="relative">
        <Input id={id} type={ver ? 'text' : 'password'} autoComplete={autoComplete} value={valor} onChange={(e) => aoMudar(e.target.value)} className="pr-12" required />
        <button type="button" onClick={() => setVer(!ver)} className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}>
          {ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {mostrarForca && valor && (
        <div className="flex items-center gap-2" aria-live="polite">
          <Progress value={f.nota * 25} className="h-1.5 flex-1" aria-label="Força da senha" />
          <span className="w-16 text-right text-xs text-muted-foreground">{f.rotulo}</span>
        </div>
      )}
    </div>
  )
}

// Limite de tentativas de login no aparelho (o Supabase também limita por IP no servidor)
const MAX_TENTATIVAS = 5
const BLOQUEIO_MS = 60_000
function lerBloqueio(): { falhas: number; ate: number } {
  try {
    return JSON.parse(localStorage.getItem('tentativasLogin') ?? '') as { falhas: number; ate: number }
  } catch {
    return { falhas: 0, ate: 0 }
  }
}

export function Entrar() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const bloqueio = lerBloqueio()
  const bloqueado = bloqueio.ate > agora
  const motivo = sessionStorage.getItem('motivoSaida')
  const navegarEntrar = useNavigate()

  useEffect(() => {
    if (motivo) sessionStorage.removeItem('motivoSaida')
  }, [motivo])
  useEffect(() => {
    if (!bloqueado) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [bloqueado])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (bloqueado) return
    setEnviando(true)
    setErro(null)
    let error
    try {
      ;({ error } = await comPrazo(supabase.auth.signInWithPassword({ email: email.trim(), password: senha })))
    } catch {
      setEnviando(false)
      return setErro(SEM_RESPOSTA)
    }
    setEnviando(false)
    if (error?.code === 'email_not_confirmed') {
      // conta criada mas ainda não confirmada: volta para a tela do código
      return navegarEntrar(`/confirmar-email?email=${encodeURIComponent(email.trim())}`)
    }
    if (error) {
      const falhas = bloqueio.falhas + 1
      localStorage.setItem('tentativasLogin', JSON.stringify({ falhas: falhas >= MAX_TENTATIVAS ? 0 : falhas, ate: falhas >= MAX_TENTATIVAS ? Date.now() + BLOQUEIO_MS : 0 }))
      setAgora(Date.now())
      // mensagem genérica: não revela se o e-mail está cadastrado
      setErro(error.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : 'E-mail ou senha incorretos.')
      return
    }
    localStorage.removeItem('tentativasLogin')
  }

  return (
    <Moldura titulo="Entrar">
      {motivo && (
        <div className="mb-4">
          <Aviso>{motivo}</Aviso>
        </div>
      )}
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="E-mail">{(id) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}</Campo>
        <Campo rotulo="Senha">{(id) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="current-password" />}</Campo>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        {bloqueado && <p role="alert" className="text-sm text-destructive">Muitas tentativas. Tente de novo em {Math.ceil((bloqueio.ate - agora) / 1000)} s.</p>}
        <Button type="submit" size="lg" disabled={enviando || bloqueado || !email || !senha}>{enviando ? 'Entrando…' : 'Entrar'}</Button>
      </form>
      <div className="mt-4 flex flex-col gap-1 text-sm">
        <Link to="/esqueci-senha" className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">Esqueci a senha</Link>
        <p>
          Ainda não tem conta? <Link to="/cadastro" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">Criar conta</Link>
        </p>
      </div>
    </Moldura>
  )
}

export function Cadastro() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [consentimento, setConsentimento] = useState(false)
  const [consentTransferencia, setConsentTransferencia] = useState(false)
  const [tentou, setTentou] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const navegarCadastro = useNavigate()

  const erros = {
    nome: !nome.trim() ? 'Informe seu nome.' : null,
    email: !emailValido(email) ? 'Informe um e-mail válido.' : null,
    senha: validarSenha(senha),
    confirma: confirma !== senha ? 'As senhas não conferem.' : null,
    consentimento: !consentimento ? 'É preciso autorizar o tratamento dos dados para usar o app.' : null,
    transferencia: !consentTransferencia ? 'É preciso concordar com o armazenamento dos dados nos Estados Unidos para usar o app.' : null,
  }
  const valido = Object.values(erros).every((x) => !x)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (!valido) return
    setEnviando(true)
    setErro(null)
    // Sem confirmação de e-mail (D-011) a sessão já volta; com confirmação ligada no Supabase,
    // volta sem sessão e o app abre a tela do código (D-030).
    let resp
    try {
      resp = await comPrazo(supabase.auth.signUp({ email: email.trim(), password: senha, options: { data: { nome: nome.trim(), consentimento_lgpd: true, versao_politica: VERSAO_POLITICA, politica_aceita_em: new Date().toISOString() } } }))
    } catch {
      setEnviando(false)
      return setErro(SEM_RESPOSTA)
    }
    const { data, error } = resp
    setEnviando(false)
    if (!error && !data.session) {
      // confirmação por e-mail ligada (ou e-mail já cadastrado: o Supabase responde igual, sem revelar)
      return navegarCadastro(`/confirmar-email?email=${encodeURIComponent(email.trim())}`)
    }
    if (error || !data.session) {
      // mensagem que não confirma se o e-mail já existe
      setErro(error?.code === 'weak_password' ? `Senha fraca. ${AJUDA_SENHA}` : 'Não foi possível criar a conta com esses dados. Se você já tem conta, entre ou recupere a senha.')
      return
    }
    toast.success('Conta criada. Bem-vindo(a)!')
  }

  const mostrar = (campo: keyof typeof erros) => (tentou ? erros[campo] : null)

  return (
    <Moldura titulo="Criar conta" rodapeExtra={<p className="mt-4 text-center text-xs text-muted-foreground">{AVISO_INDEPENDENTE}</p>}>
      <form onSubmit={enviar} className="grid gap-4" noValidate>
        <Campo rotulo="Nome" erro={mostrar('nome')}>{(id) => <Input id={id} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required />}</Campo>
        <Campo rotulo="E-mail" erro={mostrar('email')}>{(id) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}</Campo>
        <Campo rotulo="Senha" ajuda={AJUDA_SENHA} erro={mostrar('senha')}>
          {(id) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="new-password" mostrarForca />}
        </Campo>
        <Campo rotulo="Confirme a senha" erro={mostrar('confirma')}>{(id) => <CampoSenha id={id} valor={confirma} aoMudar={setConfirma} autoComplete="new-password" />}</Campo>
        {/* REVISÃO JURÍDICA — consentimentos específicos e destacados (LGPD, arts. 11, I; 14, § 1º; 33, VIII) */}
        <fieldset className="grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <legend className="px-1 text-sm font-semibold">Consentimento (LGPD)</legend>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <Checkbox checked={consentimento} onCheckedChange={(v) => setConsentimento(Boolean(v))} className="mt-0.5 size-5" aria-label="Consentimento LGPD" />
            <span>{TEXTO_CONSENTIMENTO_DADOS}</span>
          </label>
          {mostrar('consentimento') && <p role="alert" className="text-sm text-destructive">{erros.consentimento}</p>}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <Checkbox checked={consentTransferencia} onCheckedChange={(v) => setConsentTransferencia(Boolean(v))} className="mt-0.5 size-5" aria-label="Consentimento transferência internacional" />
            <span>{TEXTO_CONSENTIMENTO_TRANSFERENCIA}</span>
          </label>
          {mostrar('transferencia') && <p role="alert" className="text-sm text-destructive">{erros.transferencia}</p>}
          <Link to="/privacidade" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">Ler a Política de Privacidade</Link>
        </fieldset>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" size="lg" disabled={enviando}>{enviando ? 'Criando…' : 'Criar conta'}</Button>
      </form>
      <p className="mt-4 text-sm">
        Já tem conta? <Link to="/entrar" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">Entrar</Link>
      </p>
    </Moldura>
  )
}

/**
 * Esqueci a senha: envia o e-mail de recuperação. Com o SMTP e o template próprios, o e-mail traz
 * um código de 6 dígitos; com o e-mail padrão do Supabase, traz um link (D-011a). As duas formas
 * funcionam: o código é digitado aqui; o link abre o app direto na tela de nova senha.
 */
export function EsqueciSenha() {
  const [email, setEmail] = useState('')
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email')
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [espera, setEspera] = useState(0)
  const navegar = useNavigate()
  const { limparRecuperacao } = useAuth()

  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera(espera - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function pedir(e?: FormEvent) {
    e?.preventDefault()
    if (!emailValido(email)) return setErro('Informe um e-mail válido.')
    setEnviando(true)
    setErro(null)
    try {
      await comPrazo(supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: base() }))
    } catch {
      setEnviando(false)
      return setErro(SEM_RESPOSTA)
    }
    setEnviando(false)
    setEtapa('codigo')
    setEspera(60)
  }

  async function redefinir(e: FormEvent) {
    e.preventDefault()
    const errSenha = validarSenha(senha)
    if (errSenha) return setErro(errSenha)
    if (senha !== confirma) return setErro('As senhas não conferem.')
    setEnviando(true)
    setErro(null)
    const v = await comPrazo(supabase.auth.verifyOtp({ email: email.trim(), token: codigo, type: 'recovery' })).catch(() => ({ error: new Error(SEM_RESPOSTA) }))
    if (v.error) {
      setEnviando(false)
      return setErro('Código inválido ou expirado. Peça um novo código.')
    }
    const u = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (u.error) return setErro('Não foi possível salvar a nova senha. Verifique as regras da senha.')
    limparRecuperacao()
    toast.success('Senha alterada.')
    navegar('/')
  }

  return (
    <Moldura titulo="Recuperar senha">
      {etapa === 'email' ? (
        <form onSubmit={pedir} className="grid gap-4" noValidate>
          <p className="text-sm text-muted-foreground">Informe o e-mail da conta. Enviaremos um código (ou link) para cadastrar uma nova senha.</p>
          <Campo rotulo="E-mail">{(id) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Campo>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" size="lg" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar código'}</Button>
        </form>
      ) : (
        <form onSubmit={redefinir} className="grid gap-4" noValidate>
          <Aviso>Se o e-mail estiver cadastrado, você vai receber um código (ou um link). Se não chegar em alguns minutos, olhe a caixa de spam. O código vale por pouco tempo: se expirar, peça outro.</Aviso>
          <Campo rotulo="Código recebido por e-mail">
            {(id) => (
              <Input id={id} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,8}" maxLength={8} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 8))} className="text-center text-2xl tracking-[0.5em]" />
            )}
          </Campo>
          <Campo rotulo="Nova senha" ajuda={AJUDA_SENHA}>{(id) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="new-password" mostrarForca />}</Campo>
          <Campo rotulo="Confirme a nova senha">{(id) => <CampoSenha id={id} valor={confirma} aoMudar={setConfirma} autoComplete="new-password" />}</Campo>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" size="lg" disabled={enviando || codigo.length < 6}>{enviando ? 'Salvando…' : 'Salvar nova senha'}</Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={espera > 0 || enviando} onClick={() => void pedir()}>{espera > 0 ? `Reenviar código (${espera}s)` : 'Reenviar código'}</Button>
            <Button type="button" variant="ghost" onClick={() => { setEtapa('email'); setCodigo('') }}>Trocar e-mail</Button>
          </div>
        </form>
      )}
      <Link to="/entrar" className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">Voltar para o login</Link>
    </Moldura>
  )
}

/** Nova senha depois de abrir o link de recuperação (evento PASSWORD_RECOVERY). */
export function NovaSenha() {
  const { limparRecuperacao } = useAuth()
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const navegar = useNavigate()

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const errSenha = validarSenha(senha)
    if (errSenha) return setErro(errSenha)
    if (senha !== confirma) return setErro('As senhas não conferem.')
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) return setErro('Não foi possível salvar a nova senha.')
    limparRecuperacao()
    toast.success('Senha alterada.')
    navegar('/')
  }
  return (
    <Moldura titulo="Cadastrar nova senha">
      <form onSubmit={salvar} className="grid gap-4" noValidate>
        <Campo rotulo="Nova senha" ajuda={AJUDA_SENHA}>{(id) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="new-password" mostrarForca />}</Campo>
        <Campo rotulo="Confirme a nova senha">{(id) => <CampoSenha id={id} valor={confirma} aoMudar={setConfirma} autoComplete="new-password" />}</Campo>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" size="lg">Salvar nova senha</Button>
      </form>
    </Moldura>
  )
}

/**
 * "Confirme seu e-mail": usada quando a confirmação de e-mail está ligada no Supabase (D-030).
 * Código recebido por e-mail (template com {{ .Token }}) ou link do e-mail; reenvio com intervalo de 60 s.
 */
export function ConfirmarEmail() {
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [espera, setEspera] = useState(60)
  const navegar = useNavigate()

  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera(espera - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    const v = await comPrazo(supabase.auth.verifyOtp({ email, token: codigo, type: 'signup' })).catch(() => ({ error: new Error(SEM_RESPOSTA) }))
    setEnviando(false)
    if (v.error) return setErro('Código inválido ou expirado. Peça um novo código.')
    toast.success('E-mail confirmado. Bem-vindo(a)!')
  }

  async function reenviar() {
    setErro(null)
    await comPrazo(supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: base() } })).catch(() => undefined)
    setEspera(60)
    toast.success('Se o e-mail estiver aguardando confirmação, um novo código foi enviado.')
  }

  return (
    <Moldura titulo="Confirme seu e-mail">
      <form onSubmit={confirmar} className="grid gap-4" noValidate>
        <Aviso>Enviamos um código de confirmação para <strong>{email || 'o seu e-mail'}</strong>. Digite-o abaixo ou abra o link do e-mail neste aparelho.</Aviso>
        <Campo rotulo="Código de confirmação">
          {(id) => (
            <Input id={id} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 8))} className="text-center text-2xl tracking-[0.5em]" />
          )}
        </Campo>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" size="lg" disabled={enviando || codigo.length < 6 || !email}>{enviando ? 'Confirmando…' : 'Confirmar'}</Button>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={espera > 0 || !email} onClick={() => void reenviar()}>{espera > 0 ? `Reenviar código (${espera}s)` : 'Reenviar código'}</Button>
          <Button type="button" variant="ghost" onClick={() => navegar('/cadastro')}>Trocar e-mail</Button>
        </div>
      </form>
      <Link to="/entrar" className="mt-4 inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">Voltar para o login</Link>
    </Moldura>
  )
}

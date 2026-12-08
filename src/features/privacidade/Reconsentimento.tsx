import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Logo, Rodape } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { NOME_APP } from '@/domain/avisos'
import { comPrazo, SEM_RESPOSTA } from '@/lib/prazo'
import { supabase } from '@/lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { DATA_POLITICA, TEXTO_CONSENTIMENTO_DADOS, TEXTO_CONSENTIMENTO_TRANSFERENCIA, VERSAO_POLITICA } from './textos'


/**
 * Aceite da política nova por quem já tem conta (REVISÃO JURÍDICA: textos em ./textos.ts).
 * Sem aceitar, a pessoa ainda pode ler a política, baixar o backup e excluir a conta.
 */
export default function Reconsentimento() {
  const { sair } = useAuth()
  const [dados, setDados] = useState(false)
  const [transferencia, setTransferencia] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function aceitar() {
    setEnviando(true)
    const { error } = await comPrazo(supabase.auth.updateUser({ data: { consentimento_lgpd: true, versao_politica: VERSAO_POLITICA, politica_aceita_em: new Date().toISOString() } })).catch(() => ({ error: new Error(SEM_RESPOSTA) }))
    setEnviando(false)
    if (error) return toast.error('Não foi possível registrar o aceite. Verifique a internet e tente de novo.')
    toast.success('Obrigado! Aceite registrado.')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <main className="mx-auto w-full max-w-xl flex-1 p-4">
        <div className="mb-4 flex items-center gap-3"><Logo /><span className="font-semibold">{NOME_APP}</span></div>
        <div className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
          <h1 className="text-xl font-bold tracking-wide uppercase">Atualizamos a Política de Privacidade</h1>
          <p className="text-sm">A nova versão ({DATA_POLITICA}) explica melhor quais dados o app guarda, onde ficam (servidores nos Estados Unidos) e como exercer os seus direitos. Para continuar usando o app, leia e confirme.</p>
          <Link to="/privacidade" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Ler a Política de Privacidade</Link>
          {/* REVISÃO JURÍDICA */}
          <fieldset className="grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
            <legend className="px-1 text-sm font-semibold">Consentimento (LGPD)</legend>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <Checkbox checked={dados} onCheckedChange={(v) => setDados(Boolean(v))} className="mt-0.5 size-5" aria-label="Consentimento LGPD" />
              <span>{TEXTO_CONSENTIMENTO_DADOS}</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <Checkbox checked={transferencia} onCheckedChange={(v) => setTransferencia(Boolean(v))} className="mt-0.5 size-5" aria-label="Consentimento transferência internacional" />
              <span>{TEXTO_CONSENTIMENTO_TRANSFERENCIA}</span>
            </label>
          </fieldset>
          <Button size="lg" disabled={!dados || !transferencia || enviando} onClick={() => void aceitar()}>{enviando ? 'Registrando…' : 'Concordo e quero continuar'}</Button>
          <Aviso>
            Não concorda? Você pode <Link to="/mais/configuracoes" className="font-medium text-primary underline">baixar um backup dos seus dados</Link> e depois <Link to="/mais/perfil" className="font-medium text-primary underline">excluir a sua conta</Link>.
          </Aviso>
          <Button variant="ghost" onClick={() => void sair()}>Sair</Button>
        </div>
      </main>
      <Rodape />
    </div>
  )
}

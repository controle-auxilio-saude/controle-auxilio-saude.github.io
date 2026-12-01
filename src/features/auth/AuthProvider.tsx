import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { abrirBanco, apagarBancoLocal, banco } from '@/data/db'
import { garantirPadroes } from '@/data/repositorio'
import { iniciarSyncAutomatico, sincronizar } from '@/data/sync'
import { supabase } from '@/lib/supabase'

interface AuthCtx {
  sessao: Session | null
  carregando: boolean
  /** true quando o usuário chegou pelo link de redefinição de senha */
  recuperacao: boolean
  limparRecuperacao: () => void
  sair: (motivo?: string) => Promise<void>
}

const Ctx = createContext<AuthCtx>({ sessao: null, carregando: true, recuperacao: false, limparRecuperacao: () => {}, sair: async () => {} })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [recuperacao, setRecuperacao] = useState(false)
  const pararSync = useRef<(() => void) | null>(null)
  const usuario = sessao?.user.id
  // abre o banco local já no render (idempotente), antes de as telas consultarem o Dexie
  if (usuario) abrirBanco(usuario)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperacao(true)
      setSessao(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Abre o banco local do usuário e liga a sincronização
  useEffect(() => {
    if (!usuario) return
    void supabase.from('perfis').select('*').maybeSingle().then(({ data }) => data && banco().perfil.put(data))
    void garantirPadroes().then(() => sincronizar())
    pararSync.current = iniciarSyncAutomatico()
    return () => {
      pararSync.current?.()
      pararSync.current = null
    }
  }, [usuario])

  const sair = async (motivo?: string) => {
    try {
      await sincronizar()
    } catch {
      /* segue para o logout mesmo offline */
    }
    pararSync.current?.()
    await supabase.auth.signOut({ scope: 'local' })
    await apagarBancoLocal()
    if (motivo) sessionStorage.setItem('motivoSaida', motivo)
    setSessao(null)
  }

  return <Ctx.Provider value={{ sessao, carregando, recuperacao, limparRecuperacao: () => setRecuperacao(false), sair }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx)

/** Encerra a sessão após inatividade (padrão 30 min; configurável). */
export function useInatividade(minutos: number) {
  const { sessao, sair } = useAuth()
  useEffect(() => {
    if (!sessao || minutos <= 0) return
    let t: ReturnType<typeof setTimeout>
    const reiniciar = () => {
      clearTimeout(t)
      t = setTimeout(() => void sair('Sessão encerrada por inatividade.'), minutos * 60_000)
    }
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    eventos.forEach((e) => window.addEventListener(e, reiniciar, { passive: true }))
    reiniciar()
    return () => {
      clearTimeout(t)
      eventos.forEach((e) => window.removeEventListener(e, reiniciar))
    }
  }, [sessao, minutos, sair])
}

// eslint-disable-next-line react-refresh/only-export-components
export async function marcarOnboardingConcluido() {
  const { data: u } = await supabase.auth.getUser()
  const id = u.user?.id
  if (!id) return
  // marca localmente primeiro (funciona offline) e depois no servidor
  const local = await banco().perfil.get(id)
  if (local) await banco().perfil.put({ ...local, onboarding_concluido: true })
  const { data } = await supabase.from('perfis').update({ onboarding_concluido: true }).eq('id', id).select().maybeSingle()
  if (data) await banco().perfil.put(data)
}

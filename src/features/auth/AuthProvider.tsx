import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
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

/**
 * Só a sessão do Supabase Auth. O banco local (Dexie) e a sincronização ficam em
 * AppAutenticado, carregado depois do login (a tela de entrada abre mais rápido).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [recuperacao, setRecuperacao] = useState(false)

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

  const sair = async (motivo?: string) => {
    const [{ sincronizar, pararSyncAutomatico }, { apagarBancoLocal }] = await Promise.all([import('@/data/sync'), import('@/data/db')])
    try {
      await sincronizar()
    } catch {
      /* segue para o logout mesmo offline */
    }
    pararSyncAutomatico()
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
// eslint-disable-next-line react-refresh/only-export-components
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

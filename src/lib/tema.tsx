import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type PreferenciaTema = 'sistema' | 'claro' | 'escuro'
interface Ctx {
  preferencia: PreferenciaTema
  tema: 'light' | 'dark'
  definir: (p: PreferenciaTema) => void
}
const TemaCtx = createContext<Ctx>({ preferencia: 'sistema', tema: 'light', definir: () => {} })

const escuroDoSistema = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false

export function TemaProvider({ children }: { children: ReactNode }) {
  const [preferencia, setPreferencia] = useState<PreferenciaTema>(() => (localStorage.getItem('tema') as PreferenciaTema) || 'sistema')
  const [sistemaEscuro, setSistemaEscuro] = useState(escuroDoSistema)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const f = () => setSistemaEscuro(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])

  const tema = preferencia === 'sistema' ? (sistemaEscuro ? 'dark' : 'light') : preferencia === 'escuro' ? 'dark' : 'light'
  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'dark' ? '#0b1f1d' : '#0f766e')
  }, [tema])

  const definir = (p: PreferenciaTema) => {
    localStorage.setItem('tema', p)
    setPreferencia(p)
  }
  return <TemaCtx.Provider value={{ preferencia, tema, definir }}>{children}</TemaCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTema = () => useContext(TemaCtx)

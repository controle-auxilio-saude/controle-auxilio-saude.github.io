import { BarChart3, CircleHelp, CloudOff, HandCoins, Home, LoaderCircle, Menu, Plus, ReceiptText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Logo, Rodape } from '@/components/comum'
import { NOME_APP } from '@/domain/avisos'
import { useConfig, usePendentes } from '@/data/repositorio'
import { estadoSync, ouvirSync } from '@/data/sync'
import { cn } from '@/lib/utils'
import { useInatividade } from '../auth/AuthProvider'

const ITENS = [
  { para: '/', rotulo: 'Início', icone: Home, fim: true },
  { para: '/lancar', rotulo: 'Lançar', icone: ReceiptText },
  { para: '/recebimentos', rotulo: 'Recebidos', icone: HandCoins },
  { para: '/graficos', rotulo: 'Relatórios', icone: BarChart3 },
  { para: '/duvidas', rotulo: 'Dúvidas', icone: CircleHelp },
  { para: '/mais', rotulo: 'Mais', icone: Menu },
]

function IndicadorSync() {
  const [estado, setEstado] = useState(estadoSync())
  const pendentes = usePendentes()
  useEffect(() => {
    const parar = ouvirSync(setEstado)
    return () => {
      parar()
    }
  }, [])
  if (estado === 'sincronizando') return <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label="Sincronizando" />
  if (estado === 'offline' || estado === 'erro')
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status">
        <CloudOff className="size-4" aria-hidden /> {estado === 'offline' ? 'Offline' : 'Sem sincronizar'}
        {pendentes > 0 && ` · ${pendentes} pendente(s)`}
      </span>
    )
  return null
}

export function AppShell() {
  const config = useConfig()
  useInatividade(config?.preferencias?.inatividadeMin ?? 30)
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const mostrarFab = !pathname.startsWith('/lancar') && !pathname.startsWith('/despesa')

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded focus:bg-background focus:p-2">Pular para o conteúdo</a>

      {/* Menu lateral (computador) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card lg:flex">
        <div className="flex items-center gap-3 p-4">
          <Logo className="size-9" />
          <span className="text-sm font-semibold leading-tight">{NOME_APP}</span>
        </div>
        <nav aria-label="Principal" className="grid gap-1 px-2">
          {ITENS.map(({ para, rotulo, icone: Icone, fim }) => (
            <NavLink key={para} to={para} end={fim} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-muted', isActive && 'bg-primary/10 text-primary')}>
              <Icone className="size-5" aria-hidden />
              {rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto p-4">
          <IndicadorSync />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur lg:hidden">
          <Logo className="size-8" />
          <span className="truncate text-sm font-semibold">{NOME_APP}</span>
          <span className="ml-auto">
            <IndicadorSync />
          </span>
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 lg:px-8 lg:pb-8">
          <Outlet />
        </main>
        <Rodape className="pb-28 lg:pb-4" />
      </div>

      {mostrarFab && (
        <button
          type="button"
          onClick={() => navegar('/lancar')}
          className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105 hover:bg-primary/90 active:scale-95 lg:right-8 lg:bottom-8"
          aria-label="Nova despesa"
        >
          <Plus className="size-7" aria-hidden />
        </button>
      )}

      {/* Barra inferior (celular e tablet) */}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {ITENS.map(({ para, rotulo, icone: Icone, fim }) => (
          <NavLink key={para} to={para} end={fim} className={({ isActive }) => cn('flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-medium text-muted-foreground sm:text-xs', isActive && 'text-primary')}>
            <Icone className="size-6" aria-hidden />
            {rotulo}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

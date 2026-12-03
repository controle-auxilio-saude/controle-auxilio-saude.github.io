import { lazy, Suspense, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { Carregando } from '@/components/Carregando'
import { ErroCarregamento } from '@/components/ErroCarregamento'
import { Toaster } from '@/components/ui/sonner'
import { TemaProvider } from '@/lib/tema'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { AvisoAtualizacao } from '@/features/layout/AvisoAtualizacao'

// Todas as telas carregadas sob demanda (pacote inicial pequeno = abre rápido no celular)
const Entrar = lazy(() => import('@/features/auth/TelasAuth').then((m) => ({ default: m.Entrar })))
const Cadastro = lazy(() => import('@/features/auth/TelasAuth').then((m) => ({ default: m.Cadastro })))
const EsqueciSenha = lazy(() => import('@/features/auth/TelasAuth').then((m) => ({ default: m.EsqueciSenha })))
const ConfirmarEmail = lazy(() => import('@/features/auth/TelasAuth').then((m) => ({ default: m.ConfirmarEmail })))

const Politica = lazy(() => import('@/features/privacidade/Politica'))
const AppAutenticado = lazy(() => import('@/features/AppAutenticado'))

function Carregar({ children }: { children: ReactNode }) {
  return (
    <ErroCarregamento>
      <Suspense fallback={<Carregando />}>{children}</Suspense>
    </ErroCarregamento>
  )
}

function Rotas() {
  const { sessao, carregando } = useAuth()
  if (carregando) return <div className="p-4"><Carregando /></div>
  if (!sessao) {
    return (
      <Carregar>
        <Routes>
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/esqueci-senha" element={<EsqueciSenha />} />
          <Route path="/confirmar-email" element={<ConfirmarEmail />} />
          <Route path="/privacidade" element={<Politica />} />
          <Route path="*" element={<Navigate to="/entrar" replace />} />
        </Routes>
      </Carregar>
    )
  }
  return (
    <Carregar>
      <AppAutenticado key={sessao.user.id} userId={sessao.user.id} />
    </Carregar>
  )
}

export default function App() {
  return (
    <TemaProvider>
      <AuthProvider>
        <HashRouter>
          <Rotas />
        </HashRouter>
        <Toaster position="top-center" richColors closeButton />
        <AvisoAtualizacao />
      </AuthProvider>
    </TemaProvider>
  )
}

import { lazy, Suspense, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Carregando } from '@/components/comum'
import { Toaster } from '@/components/ui/sonner'
import { usePerfil } from '@/data/repositorio'
import { TemaProvider } from '@/lib/tema'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { Cadastro, Entrar, EsqueciSenha, NovaSenha } from '@/features/auth/TelasAuth'
import { AppShell } from '@/features/layout/AppShell'
import { AvisoAtualizacao } from '@/features/layout/AvisoAtualizacao'
import { Inicio } from '@/features/inicio/Inicio'
import { Mes } from '@/features/inicio/Mes'
import { Lancar } from '@/features/despesas/Lancar'

// Telas pesadas carregadas sob demanda (gráficos, importação, exportação, busca)
const Painel = lazy(() => import('@/features/painel/Painel'))
const EditarDespesa = lazy(() => import('@/features/despesas/EditarDespesa'))
const Lote = lazy(() => import('@/features/despesas/Lote'))
const ListaFiltrada = lazy(() => import('@/features/despesas/ListaFiltrada'))
const Duvidas = lazy(() => import('@/features/duvidas/Duvidas'))
const Documento = lazy(() => import('@/features/duvidas/Documento'))
const Mais = lazy(() => import('@/features/mais/Mais'))
const Glosas = lazy(() => import('@/features/glosas/Glosas'))
const Importacao = lazy(() => import('@/features/importacao/Importacao'))
const Exportacoes = lazy(() => import('@/features/exportacoes/Exportacoes'))
const Beneficiarios = lazy(() => import('@/features/config/Beneficiarios'))
const Configuracoes = lazy(() => import('@/features/config/Configuracoes'))
const Perfil = lazy(() => import('@/features/config/Perfil'))
const Assistente = lazy(() => import('@/features/onboarding/Assistente'))

function Carregar({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Carregando />}>{children}</Suspense>
}

function RotasAutenticadas() {
  const perfil = usePerfil()
  const { recuperacao } = useAuth()
  const { pathname } = useLocation()
  if (recuperacao) return <NovaSenha />
  // primeiro uso: assistente (perfil e dependentes), que pode ser pulado
  if (perfil && !perfil.onboarding_concluido && pathname !== '/boas-vindas') return <Navigate to="/boas-vindas" replace />
  return (
    <Routes>
      <Route path="/boas-vindas" element={<Carregar><Assistente /></Carregar>} />
      <Route element={<AppShell />}>
        <Route index element={<Inicio />} />
        <Route path="mes/:comp" element={<Mes />} />
        <Route path="lancar" element={<Lancar />} />
        <Route path="lote" element={<Carregar><Lote /></Carregar>} />
        <Route path="despesa/:id" element={<Carregar><EditarDespesa /></Carregar>} />
        <Route path="despesas" element={<Carregar><ListaFiltrada /></Carregar>} />
        <Route path="graficos" element={<Carregar><Painel /></Carregar>} />
        <Route path="duvidas" element={<Carregar><Duvidas /></Carregar>} />
        <Route path="duvidas/doc/:doc" element={<Carregar><Documento /></Carregar>} />
        <Route path="mais" element={<Carregar><Mais /></Carregar>} />
        <Route path="mais/glosas" element={<Carregar><Glosas /></Carregar>} />
        <Route path="mais/importar" element={<Carregar><Importacao /></Carregar>} />
        <Route path="mais/exportar" element={<Carregar><Exportacoes /></Carregar>} />
        <Route path="mais/beneficiarios" element={<Carregar><Beneficiarios /></Carregar>} />
        <Route path="mais/configuracoes" element={<Carregar><Configuracoes /></Carregar>} />
        <Route path="mais/perfil" element={<Carregar><Perfil /></Carregar>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function Rotas() {
  const { sessao, carregando } = useAuth()
  if (carregando) return <div className="p-4"><Carregando /></div>
  if (!sessao) {
    return (
      <Routes>
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/esqueci-senha" element={<EsqueciSenha />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    )
  }
  return <RotasAutenticadas key={sessao.user.id} />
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

import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Carregando } from '@/components/Carregando'
import { ErroCarregamento } from '@/components/ErroCarregamento'
import { abrirBanco, banco } from '@/data/db'
import { garantirPadroes, usePerfil } from '@/data/repositorio'
import { migrarChaveIaAntiga } from '@/data/chaveIa'
import { iniciarSyncAutomatico, sincronizar } from '@/data/sync'
import { supabase } from '@/lib/supabase'
import { useAuth } from './auth/AuthProvider'
import { aceitouPoliticaAtual } from './privacidade/textos'

const NovaSenha = lazy(() => import('@/features/auth/TelasAuth').then((m) => ({ default: m.NovaSenha })))
const AppShell = lazy(() => import('@/features/layout/AppShell').then((m) => ({ default: m.AppShell })))
const Inicio = lazy(() => import('@/features/inicio/Inicio').then((m) => ({ default: m.Inicio })))
const Mes = lazy(() => import('@/features/inicio/Mes').then((m) => ({ default: m.Mes })))
const Lancar = lazy(() => import('@/features/despesas/Lancar').then((m) => ({ default: m.Lancar })))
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
const Recebimentos = lazy(() => import('@/features/recebimentos/Recebimentos'))
const Politica = lazy(() => import('@/features/privacidade/Politica'))
const Reconsentimento = lazy(() => import('@/features/privacidade/Reconsentimento'))
const Assistente = lazy(() => import('@/features/onboarding/Assistente'))

function Carregar({ children }: { children: ReactNode }) {
  return (
    <ErroCarregamento>
      <Suspense fallback={<Carregando />}>{children}</Suspense>
    </ErroCarregamento>
  )
}

/** Pré-carrega todas as telas após o login, para funcionarem mesmo sem internet. */
function preCarregarTelas() {
  const telas = [
    () => import('@/features/layout/AppShell'), () => import('@/features/inicio/Inicio'), () => import('@/features/inicio/Mes'),
    () => import('@/features/despesas/Lancar'), () => import('@/features/despesas/EditarDespesa'), () => import('@/features/despesas/Lote'),
    () => import('@/features/despesas/ListaFiltrada'), () => import('@/features/painel/Painel'), () => import('@/features/duvidas/Duvidas'),
    () => import('@/features/duvidas/Documento'), () => import('@/features/mais/Mais'), () => import('@/features/glosas/Glosas'),
    () => import('@/features/importacao/Importacao'), () => import('@/features/exportacoes/Exportacoes'), () => import('@/features/config/Beneficiarios'),
    () => import('@/features/config/Configuracoes'), () => import('@/features/config/Perfil'), () => import('@/features/recebimentos/Recebimentos'),
    () => import('@/features/inicio/GraficoAnual'),
  ]
  const ocioso = (window as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500))
  ocioso(() => void Promise.allSettled(telas.map((t) => t())))
}

/** Parte do app que só existe com sessão: banco local (Dexie), sincronização e rotas. */
export default function AppAutenticado({ userId }: { userId: string }) {
  // abre o banco local já no render (idempotente), antes de as telas consultarem o Dexie
  abrirBanco(userId)
  useEffect(() => {
    preCarregarTelas()
    void supabase.from('perfis').select('*').maybeSingle().then(({ data }) => data && banco().perfil.put(data))
    // padrões locais na hora (app utilizável offline); a sincronização baixa primeiro e descarta
    // os padrões deste aparelho se a conta já tiver os seus na nuvem (vários aparelhos, sem duplicar)
    void migrarChaveIaAntiga()
      .catch(() => undefined)
      .then(() => garantirPadroes())
      .then(() => sincronizar())
    return iniciarSyncAutomatico()
  }, [userId])
  return <Rotas />
}

function Rotas() {
  const perfil = usePerfil()
  const { recuperacao, sessao } = useAuth()
  const { pathname } = useLocation()
  if (recuperacao) return <Carregar><NovaSenha /></Carregar>
  // política nova: pede o aceite antes de continuar (liberados: política, backup e exclusão da conta)
  const aceitou = aceitouPoliticaAtual(sessao?.user.user_metadata)
  if (!aceitou && !['/privacidade', '/mais/configuracoes', '/mais/perfil'].includes(pathname)) return <Carregar><Reconsentimento /></Carregar>
  // primeiro uso: assistente (perfil e dependentes), que pode ser pulado
  if (aceitou && perfil && !perfil.onboarding_concluido && pathname !== '/boas-vindas') return <Navigate to="/boas-vindas" replace />
  return (
    <Routes>
      <Route path="/boas-vindas" element={<Carregar><Assistente /></Carregar>} />
      <Route element={<Carregar><AppShell /></Carregar>}>
        <Route index element={<Carregar><Inicio /></Carregar>} />
        <Route path="mes/:comp" element={<Carregar><Mes /></Carregar>} />
        <Route path="lancar" element={<Carregar><Lancar /></Carregar>} />
        <Route path="lote" element={<Carregar><Lote /></Carregar>} />
        <Route path="despesa/:id" element={<Carregar><EditarDespesa /></Carregar>} />
        <Route path="despesas" element={<Carregar><ListaFiltrada /></Carregar>} />
        <Route path="graficos" element={<Carregar><Painel /></Carregar>} />
        <Route path="duvidas" element={<Carregar><Duvidas /></Carregar>} />
        <Route path="duvidas/doc/:doc" element={<Carregar><Documento /></Carregar>} />
        <Route path="mais" element={<Carregar><Mais /></Carregar>} />
        <Route path="recebimentos" element={<Carregar><Recebimentos /></Carregar>} />
        <Route path="mais/recebimentos" element={<Navigate to="/recebimentos" replace />} />
        <Route path="mais/glosas" element={<Carregar><Glosas /></Carregar>} />
        <Route path="mais/importar" element={<Carregar><Importacao /></Carregar>} />
        <Route path="mais/exportar" element={<Carregar><Exportacoes /></Carregar>} />
        <Route path="mais/beneficiarios" element={<Carregar><Beneficiarios /></Carregar>} />
        <Route path="mais/configuracoes" element={<Carregar><Configuracoes /></Carregar>} />
        <Route path="mais/perfil" element={<Carregar><Perfil /></Carregar>} />
        <Route path="privacidade" element={<Carregar><Politica autenticado /></Carregar>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { FAMILIA, nomeTitular, selecaoValida, type Selecao } from '@/domain/titulares'
import type { Titular } from '@/domain/tipos'
import { usuarioDoBanco } from './db'
import { useConfig, usePerfil, useTitulares } from './repositorio'

/**
 * Pessoa escolhida (um titular ou a Família) para Início, Mês, Recebidos e Relatórios.
 * Fica guardada neste aparelho e vale em todas as telas ao mesmo tempo. D-035
 */
const ouvintes = new Set<() => void>()
const chave = () => {
  try {
    return `pessoa:${usuarioDoBanco()}`
  } catch {
    return 'pessoa:'
  }
}
function ler(): string | null {
  try {
    return localStorage.getItem(chave())
  } catch {
    return null
  }
}
export function escolherPessoa(sel: Selecao) {
  try {
    localStorage.setItem(chave(), sel)
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  ouvintes.forEach((f) => f())
}
function assinar(f: () => void) {
  ouvintes.add(f)
  const aoMudarEmOutraAba = (e: StorageEvent) => {
    if (e.key === chave()) f()
  }
  window.addEventListener('storage', aoMudarEmOutraAba)
  return () => {
    ouvintes.delete(f)
    window.removeEventListener('storage', aoMudarEmOutraAba)
  }
}

export interface Pessoas {
  /** Titulares ativos, o principal primeiro. */
  titulares: Titular[]
  carregando: boolean
  /** Há mais de um titular (mostra os seletores e a Família). */
  varios: boolean
  sel: Selecao
  escolher: (sel: Selecao) => void
  nome: (t: Titular | null | undefined) => string
  nomePorId: (id: string | null | undefined) => string
  nomeFamilia: string
  nomeDaSelecao: string
  /** Titular para um novo lançamento: o escolhido, ou o principal quando a seleção é a Família. */
  titularParaLancar: string | null
}

export function usePessoas(): Pessoas {
  const lista = useTitulares()
  const perfil = usePerfil()
  const config = useConfig()
  const bruto = useSyncExternalStore(assinar, ler, () => null)
  const titulares = useMemo(() => lista ?? [], [lista])
  const sel = selecaoValida(bruto, titulares)
  const nome = useCallback((t: Titular | null | undefined) => nomeTitular(t, titulares, perfil?.nome), [titulares, perfil?.nome])
  const nomePorId = (id: string | null | undefined) => nome(titulares.find((t) => t.id === id) ?? titulares[0])
  const nomeFamilia = config?.preferencias?.nomeFamilia?.trim() || 'Família'
  return {
    titulares,
    carregando: lista === undefined,
    varios: titulares.length > 1,
    sel,
    escolher: escolherPessoa,
    nome,
    nomePorId,
    nomeFamilia,
    nomeDaSelecao: sel === FAMILIA ? nomeFamilia : nomePorId(sel),
    titularParaLancar: sel === FAMILIA ? (titulares[0]?.id ?? null) : sel,
  }
}

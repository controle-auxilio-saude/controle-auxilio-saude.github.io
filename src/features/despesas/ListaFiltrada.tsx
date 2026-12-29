import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { Cabecalho, Carregando, Vazio, Valor } from '@/components/comum'
import { somar } from '@/domain/dinheiro'
import { filtrar, nomeCategoria, type Filtros } from '@/domain/painel'
import type { StatusDespesa } from '@/domain/tipos'
import type { CategoriaId } from '@/domain/categorias'
import { useDependentes, useDespesas } from '@/data/repositorio'
import { ItemDespesa } from './ItemDespesa'
import { usePessoas } from '@/data/pessoa'
import { daSelecao, FAMILIA } from '@/domain/titulares'

/** Lista filtrada aberta a partir de um clique nos gráficos do painel. */
export default function ListaFiltrada() {
  const [p] = useSearchParams()
  const despesas = useDespesas()
  const dependentes = useDependentes()
  const pessoas = usePessoas()
  const f: Filtros = {
    ano: Number(p.get('ano')) || undefined,
    mes: Number(p.get('mes')) || undefined,
    categoria: (p.get('categoria') as CategoriaId) || undefined,
    beneficiario: p.get('beneficiario') || undefined,
    status: (p.get('status') as StatusDespesa | 'glosado') || undefined,
    prestador: p.get('prestador') || undefined,
    exterior: p.get('exterior') === '1' || undefined,
  }
  const lista = useMemo(() => filtrar(daSelecao(despesas ?? [], pessoas.sel, pessoas.titulares), f).sort((a, b) => b.data_despesa.localeCompare(a.data_despesa)), [despesas, p, pessoas.sel, pessoas.titulares]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!despesas) return <Carregando />
  const desc = [pessoas.varios && pessoas.nomeDaSelecao, f.ano, f.mes && `mês ${f.mes}`, f.categoria && nomeCategoria(f.categoria), f.status, f.prestador && 'prestador selecionado'].filter(Boolean).join(' · ')
  return (
    <>
      <Cabecalho titulo="Despesas filtradas" subtitulo={desc || 'Todas'} voltar="/graficos" />
      <p className="mb-3 text-sm">{lista.length} despesa(s) · <Valor v={somar(lista.map((d) => d.valor_pago))} className="font-semibold" /></p>
      {lista.length === 0 ? <Vazio titulo="Nenhuma despesa com esses filtros" /> : <ul className="grid gap-2">{lista.map((d) => <ItemDespesa key={d.id} d={d} dependentes={dependentes} nomeTitular={pessoas.varios && pessoas.sel === FAMILIA ? pessoas.nomePorId(d.titular_id) : undefined} />)}</ul>}
    </>
  )
}

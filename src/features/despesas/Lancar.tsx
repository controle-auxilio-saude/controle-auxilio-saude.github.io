import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Cabecalho, Campo, CampoMoeda } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIAS, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { competenciaDe, hojeISO, nomeCompetencia } from '@/domain/datas'
import { formatarBRL } from '@/domain/dinheiro'
import { novaDespesa } from '@/domain/fabrica'
import type { Despesa } from '@/domain/tipos'
import { anexarArquivo, salvar, useDependentes } from '@/data/repositorio'
import { usuarioDoBanco } from '@/data/db'
import { FormDespesa, Select } from './FormDespesa'
import { ICONES, CORES } from './IconeCategoria'

/**
 * Lançamento rápido em até 3 toques: valor → categoria (grade de ícones) → data (padrão hoje).
 * "Mais detalhes" abre o formulário completo.
 */
export function Lancar() {
  const [params] = useSearchParams()
  const comp = params.get('comp')
  const navegar = useNavigate()
  const dependentes = useDependentes()
  const dataPadrao = comp && comp !== competenciaDe(hojeISO()) ? `${comp}-01` : hojeISO()
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1)
  const [valor, setValor] = useState<number | null>(null)
  const [categoria, setCategoria] = useState<CategoriaId | null>(null)
  const [data, setData] = useState(dataPadrao)
  const [beneficiario, setBeneficiario] = useState('')
  const [detalhes, setDetalhes] = useState<Despesa | null>(null)

  const montar = () =>
    novaDespesa({
      user_id: usuarioDoBanco(),
      valor_pago: valor ?? 0,
      categoria: categoria ?? 'consultas',
      subcategoria: categoria ? (subcategoriasDa(categoria)[0]?.id ?? null) : null,
      data_despesa: data,
      competencia: comp ?? competenciaDe(data),
      beneficiario_id: beneficiario || null,
    })

  async function gravar(d: Despesa, arquivos: File[] = []) {
    await salvar('despesas', d)
    for (const f of arquivos) await anexarArquivo(d.id, f, f.name)
    toast.success(`Despesa de ${formatarBRL(d.valor_pago)} lançada em ${nomeCompetencia(d.competencia)}.`)
    navegar(`/mes/${d.competencia}`)
  }

  if (detalhes) {
    return (
      <>
        <Cabecalho titulo="Nova despesa" subtitulo="Preencha o que tiver. O checklist mostra os documentos exigidos." />
        <FormDespesa inicial={detalhes} salva={false} aoSalvar={gravar} />
      </>
    )
  }

  return (
    <>
      <Cabecalho titulo="Lançar despesa" subtitulo={`Passo ${etapa} de 3${comp ? ` · ${nomeCompetencia(comp)}` : ''}`} />
      <div className="mx-auto max-w-xl">
        {etapa === 1 && (
          <form onSubmit={(e) => { e.preventDefault(); if (valor) setEtapa(2) }} className="grid gap-4">
            <Campo rotulo="Quanto você pagou?">{(id) => <CampoMoeda id={id} valor={valor} aoMudar={setValor} autoFocus className="[&_input]:h-16 [&_input]:text-3xl [&_input]:font-semibold" />}</Campo>
            <Button type="submit" size="lg" disabled={!valor}>Continuar</Button>
          </form>
        )}

        {etapa === 2 && (
          <div className="grid gap-3">
            <p className="font-medium">Qual a categoria? <span className="text-muted-foreground">({formatarBRL(valor)})</span></p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {CATEGORIAS.map((c) => {
                const I = ICONES[c.id]
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => { setCategoria(c.id); setEtapa(3) }}
                      className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl bg-card p-2 text-center text-xs font-medium ring-1 ring-foreground/10 transition hover:ring-primary active:scale-95"
                    >
                      <span className="grid size-11 place-items-center rounded-full text-white" style={{ background: CORES[c.id] }} aria-hidden><I className="size-6" /></span>
                      {c.nome}
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button variant="ghost" onClick={() => setEtapa(1)}>Voltar</Button>
          </div>
        )}

        {etapa === 3 && (
          <form onSubmit={(e) => { e.preventDefault(); void gravar(montar()) }} className="grid gap-4">
            <Campo rotulo="Data da despesa" ajuda="Padrão: hoje.">{(id) => <Input id={id} type="date" value={data} onChange={(e) => setData(e.target.value)} required />}</Campo>
            {dependentes.length > 0 && (
              <Campo rotulo="Para quem?">
                {(id) => (
                  <Select id={id} value={beneficiario} onChange={(e) => setBeneficiario(e.target.value)}>
                    <option value="">Titular</option>
                    {dependentes.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
                  </Select>
                )}
              </Campo>
            )}
            <Button type="submit" size="lg">Salvar {formatarBRL(valor)}</Button>
            <Button type="button" variant="outline" onClick={() => setDetalhes(montar())}>Mais detalhes (prestador, documentos, anexos)</Button>
            <Button type="button" variant="ghost" onClick={() => setEtapa(2)}>Voltar</Button>
          </form>
        )}
      </div>
    </>
  )
}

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
import { anexarArquivo, resolverBeneficiario, salvar } from '@/data/repositorio'
import type { ValorBeneficiario } from '@/domain/parentesco'
import { BotoesBeneficiario } from './SeletorBeneficiario'
import { usuarioDoBanco } from '@/data/db'
import { FormDespesa } from './FormDespesa'
import { ICONES, CORES } from './IconeCategoria'

/**
 * Lançamento rápido em até 3 toques: valor → categoria (grade de ícones) → data (padrão hoje).
 * "Mais detalhes" abre o formulário completo.
 */
export function Lancar() {
  const [params] = useSearchParams()
  const comp = params.get('comp')
  const navegar = useNavigate()
  const dataPadrao = comp && comp !== competenciaDe(hojeISO()) ? `${comp}-01` : hojeISO()
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1)
  const [valor, setValor] = useState<number | null>(null)
  const [categoria, setCategoria] = useState<CategoriaId | null>(null)
  const [data, setData] = useState(dataPadrao)
  const [beneficiario, setBeneficiario] = useState<ValorBeneficiario>('titular')
  const [detalhes, setDetalhes] = useState<Despesa | null>(null)

  const montar = async () =>
    novaDespesa({
      user_id: usuarioDoBanco(),
      valor_pago: valor ?? 0,
      categoria: categoria ?? 'consultas',
      subcategoria: categoria ? (subcategoriasDa(categoria)[0]?.id ?? null) : null,
      data_despesa: data,
      competencia: comp ?? competenciaDe(data),
      beneficiario_id: await resolverBeneficiario(beneficiario),
    })

  async function gravar(d: Despesa, arquivos: File[] = []) {
    try {
      await salvar('despesas', d)
    } catch {
      toast.error('Não foi possível salvar a despesa neste aparelho. Tente de novo.')
      return
    }
    for (const f of arquivos) {
      try {
        await anexarArquivo(d.id, f, f.name)
      } catch {
        toast.error(`A despesa foi salva, mas o anexo "${f.name}" não. Abra a despesa e anexe de novo.`)
      }
    }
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
          <form onSubmit={async (e) => { e.preventDefault(); await gravar(await montar()) }} className="grid gap-4">
            <Campo rotulo="Data da despesa" ajuda="Padrão: hoje.">{(id) => <Input id={id} type="date" value={data} onChange={(e) => setData(e.target.value)} required />}</Campo>
            <div className="grid gap-1.5">
              <span className="text-sm font-medium" id="de-quem">De quem é?</span>
              <BotoesBeneficiario valor={beneficiario} aoMudar={setBeneficiario} />
            </div>
            <Button type="submit" size="lg">Salvar {formatarBRL(valor)}</Button>
            <Button type="button" variant="outline" onClick={async () => setDetalhes(await montar())}>Mais detalhes (prestador, documentos, anexos)</Button>
            <Button type="button" variant="ghost" onClick={() => setEtapa(2)}>Voltar</Button>
          </form>
        )}
      </div>
    </>
  )
}

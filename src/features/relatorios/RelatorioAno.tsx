import { Download } from 'lucide-react'
import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Carregando, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { MESES } from '@/domain/datas'
import { resumoDaSelecao } from '@/domain/titulares'
import { usePessoas } from '@/data/pessoa'
import { useAdicionais, useConfig, useDespesas, useLimites, useRecebimentos } from '@/data/repositorio'
import { exportar, type Formato } from '@/lib/export/relatorio'

const GraficoAnual = lazy(() => import('../inicio/GraficoAnual'))

/** Ano a ano: gráfico mês a mês, tabela anual e downloads (saíram da tela inicial). */
export function RelatorioAno({ ano }: { ano: number }) {
  const despesas = useDespesas()
  const limites = useLimites()
  const recebimentos = useRecebimentos()
  const adicionais = useAdicionais()
  const acumularNoAno = Boolean(useConfig()?.preferencias?.excedenteAcumulaNoAno)
  const p = usePessoas()
  const resumo = useMemo(() => resumoDaSelecao(despesas ?? [], limites, adicionais, ano, { acumularNoAno, recebimentos }, p.titulares, p.sel), [despesas, limites, adicionais, ano, acumularNoAno, recebimentos, p.titulares, p.sel])
  const anterior = useMemo(() => resumoDaSelecao(despesas ?? [], limites, adicionais, ano - 1, { acumularNoAno, recebimentos }, p.titulares, p.sel), [despesas, limites, adicionais, ano, acumularNoAno, recebimentos, p.titulares, p.sel])
  if (!despesas) return <Carregando linhas={3} />

  async function baixar(f: Formato) {
    const { relatorioAnual } = await import('@/lib/export/relatorios')
    await exportar(relatorioAnual(resumo, p.varios ? p.nomeDaSelecao : undefined), f)
    toast.success('Arquivo gerado.')
  }

  return (
    <div className="grid gap-6">
      <section aria-labelledby="grafico-anual">
        <h2 id="grafico-anual" className="mb-2 text-lg font-semibold">Gráfico de {ano}</h2>
        <Suspense fallback={<Carregando linhas={1} />}>
          <GraficoAnual atual={resumo} anterior={anterior.totalGasto > 0 ? anterior : null} />
        </Suspense>
      </section>

      <section aria-labelledby="tabela-anual">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 id="tabela-anual" className="flex-1 text-lg font-semibold">Tabela de {ano}</h2>
          {(['xlsx', 'pdf', 'docx'] as const).map((f) => (
            <Button key={f} variant="outline" onClick={() => void baixar(f)}><Download aria-hidden /> {f === 'xlsx' ? 'Excel' : f === 'pdf' ? 'PDF' : 'Word'}</Button>
          ))}
        </div>
        {/* celular: cartões; computador: tabela */}
        <ul className="grid gap-2 md:hidden" aria-label={`Meses de ${ano}`}>
          {resumo.meses.map((m) => (
            <li key={m.mes}>
              <Link to={`/mes/${m.competencia}`} className="flex items-center justify-between rounded-xl bg-card p-3 text-sm ring-1 ring-foreground/5">
                <span className="font-medium">{MESES[m.mes - 1]}</span>
                <span className="text-right"><Valor v={m.totalGasto} className="block font-semibold" /><span className="text-xs text-muted-foreground">reembolsável <Valor v={m.reembolsavel} /></span></span>
              </Link>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-xl bg-muted p-3 text-sm font-semibold"><span>Total do ano</span><Valor v={resumo.totalGasto} /></li>
        </ul>
        <div className="hidden overflow-x-auto rounded-xl ring-1 ring-foreground/5 md:block">
          <table className="w-full bg-card text-sm">
            <thead className="bg-muted text-left">
              <tr>{['Mês', 'Gasto', 'Limite', 'Reembolsável', resumo.acumulaNoAno ? 'Saldo p/ próximo mês' : 'Excedente (não acumula)', 'Solicitado', 'Reembolsado', 'Glosado'].map((c) => <th key={c} className="p-2 font-medium">{c}</th>)}</tr>
            </thead>
            <tbody>
              {resumo.meses.map((m) => (
                <tr key={m.mes} className="border-t">
                  <td className="p-2"><Link to={`/mes/${m.competencia}`} className="text-primary hover:underline">{MESES[m.mes - 1]}</Link></td>
                  {[m.totalGasto, m.limite, m.reembolsavel, m.excedente, m.solicitado, m.reembolsado, m.glosado].map((v, i) => <td key={i} className="p-2 text-right"><Valor v={v} /></td>)}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 font-semibold">
              <tr>
                <td className="p-2">Total do ano</td>
                {[resumo.totalGasto, null, resumo.reembolsavel, resumo.excedente, resumo.solicitado, resumo.reembolsado, resumo.glosado].map((v, i) => <td key={i} className="p-2 text-right">{v == null ? '' : <Valor v={v} />}</td>)}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  )
}

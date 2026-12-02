import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, CampoMoeda, Carregando, Folha, Valor } from '@/components/comum'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { anoDe, competencia, MESES } from '@/domain/datas'
import { AVISO_ACUMULA_NO_ANO, AVISO_EXCEDENTE, MESES_BIMESTRE_FINAL, resumoAno, type ResumoMes } from '@/domain/limites'
import type { LimiteAdicional } from '@/domain/tipos'
import { salvar, useAdicionais, useConfig, useDespesas, useLimites, useRecebimentos } from '@/data/repositorio'
import { resumoRecebimentos } from '@/domain/recebimentos'
import { usuarioDoBanco } from '@/data/db'
import { exportar, type Formato } from '@/lib/export/relatorio'
import { cn } from '@/lib/utils'

const GraficoAnual = lazy(() => import('./GraficoAnual'))

const COR_SITUACAO = { aberto: 'secondary', solicitado: 'outline', pago: 'default' } as const
const ROTULO_SITUACAO = { aberto: 'Aberto', solicitado: 'Solicitado', pago: 'Pago' } as const

function CartaoMes({ m, acumula }: { m: ResumoMes; acumula: boolean }) {
  return (
    <Link to={`/mes/${m.competencia}`} className="block rounded-xl bg-card p-3 ring-1 ring-foreground/5 transition hover:ring-primary/40" aria-label={`${MESES[m.mes - 1]}: gasto ${m.totalGasto.toFixed(2)} reais`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{MESES[m.mes - 1]}</span>
        {m.quantidade > 0 && <Badge variant={COR_SITUACAO[m.situacao]}>{ROTULO_SITUACAO[m.situacao]}</Badge>}
      </div>
      <Valor v={m.totalGasto} className="mt-1 block text-lg font-semibold" />
      <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
        <span>Reembolsável: <Valor v={m.reembolsavel} /></span>
        {m.saldoAnterior > 0 && <span>Saldo anterior: <Valor v={m.saldoAnterior} /></span>}
        {m.excedente > 0 && <span className="text-amber-700 dark:text-amber-400">{acumula ? 'Saldo p/ próximo mês' : 'Excedente'}: <Valor v={m.excedente} /></span>}
        {m.adicionalUsado > 0 && <span className="text-primary">Adicional: <Valor v={m.adicionalUsado} /></span>}
      </div>
    </Link>
  )
}

export function Inicio() {
  const despesas = useDespesas()
  const limites = useLimites()
  const adicionais = useAdicionais()
  const recebimentos = useRecebimentos()
  const config = useConfig()
  const acumularNoAno = Boolean(config?.preferencias?.excedenteAcumulaNoAno)
  const [params, setParams] = useSearchParams()
  const ano = Number(params.get('ano')) || new Date().getFullYear()
  const setAno = (a: number) => setParams({ ano: String(a) }, { replace: true })
  const [editarAdicional, setEditarAdicional] = useState(false)

  const anos = useMemo(() => {
    const s = new Set<number>([2026, new Date().getFullYear(), ano])
    for (const d of despesas ?? []) s.add(anoDe(d.competencia))
    return [...s].sort()
  }, [despesas, ano])

  const resumo = useMemo(() => resumoAno(despesas ?? [], limites, adicionais, ano, { acumularNoAno }), [despesas, limites, adicionais, ano, acumularNoAno])
  const anterior = useMemo(() => resumoAno(despesas ?? [], limites, adicionais, ano - 1, { acumularNoAno }), [despesas, limites, adicionais, ano, acumularNoAno])
  const adicionalDoAno = adicionais.find((a) => a.ano === ano)

  if (!despesas) return <Carregando linhas={6} />

  async function baixar(f: Formato) {
    const { relatorioAnual } = await import('@/lib/export/relatorios')
    await exportar(relatorioAnual(resumo), f)
    toast.success('Arquivo gerado.')
  }

  return (
    <>
      <Cabecalho titulo="Controle anual" subtitulo="Cada ano é independente. Toque em um mês para lançar e ver as notas." />

      <div className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => setAno(ano - 1)} aria-label="Ano anterior"><ChevronLeft /></Button>
        <select value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano" className="h-11 rounded-lg border bg-background px-3 text-base font-semibold">
          {anos.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <Button variant="outline" size="icon" onClick={() => setAno(ano + 1)} aria-label="Próximo ano"><ChevronRight /></Button>
      </div>

      <section aria-label="Total do ano" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ['Gasto no ano', resumo.totalGasto],
          ['Reembolsável', resumo.reembolsavel],
          [resumo.acumulaNoAno ? 'Saldo a reembolsar' : 'Excedente', resumo.excedente],
          ['Recebido', resumoRecebimentos(recebimentos, despesas ?? [], ano).total],
        ].map(([r, v]) => (
          <div key={r as string} className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
            <p className="text-xs text-muted-foreground">{r}</p>
            <Valor v={v as number} className="text-lg font-semibold" />
          </div>
        ))}
      </section>
      {resumo.excedente > 0 && (
        <div className="mb-4">
          {resumo.acumulaNoAno ? (
            <Aviso nivel="aviso">Saldo ainda não reembolsado no ano: <Valor v={resumo.excedente} />. Ele passa para os meses seguintes e zera em 31/12. {AVISO_ACUMULA_NO_ANO}</Aviso>
          ) : (
            <Aviso nivel="aviso">Excedente do ano: <Valor v={resumo.excedente} />. {AVISO_EXCEDENTE}</Aviso>
          )}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {resumo.meses.map((m) => (
          <li key={m.mes} className={cn((MESES_BIMESTRE_FINAL as readonly number[]).includes(m.mes) && adicionalDoAno && 'ring-2 ring-primary/30 rounded-xl')}>
            <CartaoMes m={m} acumula={resumo.acumulaNoAno} />
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-3 text-sm">
        <span className="flex-1">
          Limite adicional do último bimestre (nov/dez) de {ano}: {adicionalDoAno ? <Valor v={adicionalDoAno.valor} className="font-semibold" /> : 'não informado'}
          <span className="block text-xs text-muted-foreground">Só preencha se houver ato autorizando (IN 334/2026, art. 10, §§ 4º a 7º). O limite mensal continua o mesmo.</span>
        </span>
        <Button variant="outline" onClick={() => setEditarAdicional(true)}>{adicionalDoAno ? 'Alterar' : 'Informar'}</Button>
      </div>

      <section className="mt-6" aria-labelledby="grafico-anual">
        <h2 id="grafico-anual" className="mb-2 text-lg font-semibold">Gráfico do ano</h2>
        <Suspense fallback={<Carregando linhas={1} />}>
          <GraficoAnual atual={resumo} anterior={anterior.totalGasto > 0 ? anterior : null} />
        </Suspense>
      </section>

      <section className="mt-6" aria-labelledby="tabela-anual">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 id="tabela-anual" className="flex-1 text-lg font-semibold">Tabela anual</h2>
          {(['xlsx', 'pdf', 'docx'] as const).map((f) => (
            <Button key={f} variant="outline" onClick={() => void baixar(f)}><Download aria-hidden /> {f === 'xlsx' ? 'Excel' : f === 'pdf' ? 'PDF' : 'Word'}</Button>
          ))}
        </div>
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
        <p className="text-sm text-muted-foreground md:hidden">No celular, os meses aparecem como cartões acima. Use os botões para baixar a tabela completa.</p>
      </section>

      <FolhaAdicional aberta={editarAdicional} aoFechar={() => setEditarAdicional(false)} ano={ano} atual={adicionalDoAno} />
    </>
  )
}

function FolhaAdicional({ aberta, aoFechar, ano, atual }: { aberta: boolean; aoFechar: () => void; ano: number; atual?: LimiteAdicional }) {
  const [valor, setValor] = useState<number | null>(atual?.valor ?? null)
  const [ato, setAto] = useState(atual?.ato ?? '')
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={`Limite adicional de ${ano}`} descricao="IN 334/2026, art. 10, §§ 4º a 7º: no último bimestre, o Diretor-Geral pode autorizar limite adicional. Ele não altera o limite mensal e não se repete nos anos seguintes.">
      <div className="grid gap-4">
        <Campo rotulo="Valor do limite adicional">{(id) => <CampoMoeda id={id} valor={valor} aoMudar={setValor} />}</Campo>
        <Campo rotulo="Ato que autorizou (opcional)" ajuda="Ex.: número da portaria. O app não tem essa informação nas fontes.">{(id) => <Input id={id} value={ato} onChange={(e) => setAto(e.target.value)} />}</Campo>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={async () => {
              await salvar('limites_adicionais', { id: atual?.id ?? crypto.randomUUID(), user_id: usuarioDoBanco(), ano, valor: valor ?? 0, ato: ato || null, deleted: !valor })
              toast.success('Limite adicional salvo.')
              aoFechar()
            }}
          >
            Salvar
          </Button>
          <Button variant="outline" onClick={aoFechar}>Cancelar</Button>
        </div>
      </div>
    </Folha>
  )
}

export const linkMes = (ano: number, mes: number) => `/mes/${competencia(ano, mes)}`

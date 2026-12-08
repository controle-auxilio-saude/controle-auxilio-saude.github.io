import { BarChart3, ChevronRight, Hand } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Aviso, Cabecalho, Carregando, Valor } from '@/components/comum'
import { SeletorAno } from '@/components/SeletorAno'
import { Badge } from '@/components/ui/badge'
import { anoDe, competencia, MESES } from '@/domain/datas'
import { AVISO_ACUMULA_NO_ANO, AVISO_EXCEDENTE, MESES_BIMESTRE_FINAL, resumoAno, type ResumoMes } from '@/domain/limites'
import { useAdicionais, useConfig, useDespesas, useLimites, useRecebimentos } from '@/data/repositorio'
import { resumoRecebimentos } from '@/domain/recebimentos'
import { cn } from '@/lib/utils'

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

  const anos = useMemo(() => {
    const s = new Set<number>([2026, new Date().getFullYear(), ano])
    for (const d of despesas ?? []) s.add(anoDe(d.competencia))
    return [...s].sort()
  }, [despesas, ano])

  const resumo = useMemo(() => resumoAno(despesas ?? [], limites, adicionais, ano, { acumularNoAno }), [despesas, limites, adicionais, ano, acumularNoAno])
  const adicionalDoAno = adicionais.find((a) => a.ano === ano)

  if (!despesas) return <Carregando linhas={6} />

  return (
    <>
      <Cabecalho titulo="Controle anual" aoLado={<SeletorAno ano={ano} anos={anos} aoMudar={setAno} />} />

      {/* 4 cartões: 2×2 no celular, 4 numa linha no computador */}
      <section aria-label="Total do ano" className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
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

      <p className="mb-2 flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm font-medium text-primary" role="note">
        <Hand className="size-5 shrink-0" aria-hidden /> Toque em um mês para lançar e ver as notas.
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-label={`Meses de ${ano}`}>
        {resumo.meses.map((m) => (
          <li key={m.mes} className={cn((MESES_BIMESTRE_FINAL as readonly number[]).includes(m.mes) && adicionalDoAno && 'rounded-xl ring-2 ring-primary/30')}>
            <CartaoMes m={m} acumula={resumo.acumulaNoAno} />
          </li>
        ))}
      </ul>

      <Link to={`/graficos?aba=ano&ano=${ano}`} className="mt-4 flex min-h-14 items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/5 hover:ring-primary/40">
        <BarChart3 className="size-6 shrink-0 text-primary" aria-hidden />
        <span className="flex-1"><span className="block font-medium">Gráficos e tabela de {ano}</span><span className="block text-xs text-muted-foreground">Em Relatórios: painel, gráfico do ano e downloads em Excel, PDF e Word</span></span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </>
  )
}

export const linkMes = (ano: number, mes: number) => `/mes/${competencia(ano, mes)}`

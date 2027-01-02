import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Aviso, Cabecalho, Carregando, Valor } from '@/components/comum'
import { SeletorAno } from '@/components/SeletorAno'
import { ChevronRight, FileDown } from 'lucide-react'
import { RelatorioAno } from '../relatorios/RelatorioAno'
import { CATEGORIAS, type CategoriaId } from '@/domain/categorias'
import { anoDe, MESES } from '@/domain/datas'
import { formatarBRL } from '@/domain/dinheiro'
import { AVISO_ACUMULA_NO_ANO, AVISO_EXCEDENTE } from '@/domain/limites'
import { filtraPorDespesa, filtrar, porBeneficiario, reembolsadoDosRecebidos, porCategoria, porMes, porStatus, textoDestaque, topPrestadores, totais, type Filtros } from '@/domain/painel'
import { ORDEM_STATUS, STATUS } from '@/domain/status'
import { useConfig, useDependentes, useDespesas, useLimites, usePerfil, useRecebimentos } from '@/data/repositorio'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { daSelecao, limiteDaSelecao } from '@/domain/titulares'
import { Select } from '../despesas/FormDespesa'
import { CORES } from '../despesas/IconeCategoria'

const COR_STATUS: Record<string, string> = { lancado: '#94a3b8', recepcionado: '#60a5fa', em_analise: '#f59e0b', analisado: '#8b5cf6', liberado: '#0f766e', cancelado: '#475569', glosado: '#dc2626' }
const PALETA = ['#0f766e', '#2563eb', '#d97706', '#7c3aed', '#db2777', '#16a34a', '#0891b2', '#ea580c']
const moeda = (v: unknown) => formatarBRL(Number(v))
const eixo = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR')} mil` : String(v))

function Grafico({ titulo, children, altura = 'h-72', descricao }: { titulo: string; children: React.ReactElement; altura?: string; descricao?: string }) {
  return (
    <figure className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
      <figcaption className="mb-2 font-medium">{titulo}{descricao && <span className="block text-xs font-normal text-muted-foreground">{descricao}</span>}</figcaption>
      <div className={`${altura} w-full`}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </figure>
  )
}

function PainelGraficos() {
  const todas = useDespesas()
  const pessoas = usePessoas()
  // só as despesas da pessoa escolhida (ou de todos, na Família) — D-035
  const despesas = useMemo(() => todas && daSelecao(todas, pessoas.sel, pessoas.titulares), [todas, pessoas.sel, pessoas.titulares])
  const dependentes = useDependentes()
  const limites = useLimites()
  const perfil = usePerfil()
  const acumula = Boolean(useConfig()?.preferencias?.excedenteAcumulaNoAno)
  const navegar = useNavigate()
  const [f, setF] = useState<Filtros>({ ano: new Date().getFullYear() })

  const lista = useMemo(() => filtrar(despesas ?? [], f), [despesas, f])
  const recebimentos = daSelecao(useRecebimentos(), pessoas.sel, pessoas.titulares)
  const reembolsadoRecebido = reembolsadoDosRecebidos(recebimentos, f)
  const t = totais(lista, reembolsadoRecebido)
  const cats = porCategoria(lista)
  const mensal = useMemo(() => porMes(filtrar(despesas ?? [], { ...f, mes: undefined }), f.ano ?? new Date().getFullYear(), (mes) => limiteDaSelecao(limites, f.ano ?? new Date().getFullYear(), mes, pessoas.titulares, pessoas.sel)), [despesas, f, limites, pessoas.titulares, pessoas.sel])
  const benef = porBeneficiario(lista, dependentes, perfil?.nome ?? 'Titular')
  const status = porStatus(lista)
  const prestadores = topPrestadores(lista)
  const anos = [...new Set([new Date().getFullYear(), ...(despesas ?? []).map((d) => anoDe(d.competencia))])].sort()
  const categoriasNoAno = CATEGORIAS.filter((c) => mensal.some((m) => m[c.id]))
  const mesesAcima = mensal.filter((m) => m.acimaDoLimite)

  const abrir = (extra: Record<string, string | number | undefined>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ano: f.ano, mes: f.mes, categoria: f.categoria, beneficiario: f.beneficiario, status: f.status, ...extra })) if (v != null && v !== '') q.set(k, String(v))
    navegar(`/despesas?${q}`)
  }

  if (!despesas) return <Carregando linhas={5} />

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">Toque em uma fatia ou barra para ver as despesas.</p>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <Select aria-label="Ano" value={f.ano ?? ''} onChange={(e) => setF({ ...f, ano: Number(e.target.value) || undefined })}>
          <option value="">Todos os anos</option>
          {anos.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
        <Select aria-label="Mês" value={f.mes ?? ''} onChange={(e) => setF({ ...f, mes: Number(e.target.value) || undefined })}>
          <option value="">Todos os meses</option>
          {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </Select>
        <Select aria-label="Beneficiário" value={f.beneficiario ?? ''} onChange={(e) => setF({ ...f, beneficiario: e.target.value || undefined })}>
          <option value="">Todos os beneficiários</option>
          <option value="titular">Titular</option>
          {dependentes.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
        </Select>
        <Select aria-label="Categoria" value={f.categoria ?? ''} onChange={(e) => setF({ ...f, categoria: (e.target.value || undefined) as CategoriaId | undefined })}>
          <option value="">Todas as categorias</option>
          {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Select>
        <Select aria-label="Situação" value={f.status ?? ''} onChange={(e) => setF({ ...f, status: (e.target.value || undefined) as Filtros['status'] })}>
          <option value="">Todas as situações</option>
          {ORDEM_STATUS.map((s) => <option key={s} value={s}>{STATUS[s].rotulo}</option>)}
          <option value="glosado">Com glosa</option>
        </Select>
      </div>

      <section aria-label="Totais" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ['Total gasto', <Valor key="g" v={t.gasto} />],
          ['Solicitado', <Valor key="s" v={t.solicitado} />],
          ['Reembolsado', <Valor key="r" v={t.reembolsado} />],
          ['Glosado', <Valor key="gl" v={t.glosado} />],
          ['Taxa de glosa', `${t.taxaGlosa.toLocaleString('pt-BR')}%`],
        ].map(([r, v]) => (
          <div key={r as string} className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
            <p className="text-xs text-muted-foreground">{r}</p>
            <p className="text-lg font-semibold">{v}</p>
          </div>
        ))}
      </section>

      <p className="-mt-2 mb-4 text-xs text-muted-foreground">
        Solicitado: o valor pago das despesas lançadas (ou o valor solicitado, se você informou na despesa).{' '}
        {reembolsadoRecebido != null
          ? 'Reembolsado: a soma da tela Recebidos, pelo mês de referência de cada recebimento (ou pelo mês em que caiu).'
          : filtraPorDespesa(f)
            ? 'Reembolsado: com filtro de beneficiário, categoria ou situação, conta só o valor informado em cada despesa, porque os recebimentos não são ligados a despesas.'
            : 'Reembolsado: lance o que você recebeu na tela Recebidos para ele aparecer aqui.'}
      </p>

      <p className="mb-4 rounded-xl bg-primary/5 p-3 text-sm">{textoDestaque(cats)}</p>

      {lista.length === 0 ? (
        <Aviso>Nenhuma despesa com esses filtros.</Aviso>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Grafico titulo="Gasto por categoria">
            <PieChart>
              <Pie data={cats} dataKey="valor" nameKey="nome" innerRadius="55%" outerRadius="85%" paddingAngle={1} onClick={(d) => abrir({ categoria: (d as unknown as { chave: string }).chave })} className="cursor-pointer">
                {cats.map((c) => <Cell key={c.chave} fill={CORES[c.chave as CategoriaId]} />)}
              </Pie>
              <Tooltip formatter={(v, _n, item) => `${moeda(v)} (${(item.payload as { percentual: number }).percentual.toLocaleString('pt-BR')}%)`} />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} formatter={(v, e) => `${v} ${((e.payload as unknown as { percentual: number }).percentual ?? 0).toLocaleString('pt-BR')}%`} />
            </PieChart>
          </Grafico>

          <Grafico titulo="Gasto mensal por categoria">
            <BarChart data={mensal}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={eixo} />
              <Tooltip formatter={moeda} />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11 }} />
              {categoriasNoAno.map((c) => (
                <Bar key={c.id} dataKey={c.id} name={c.nome} stackId="a" fill={CORES[c.id]} className="cursor-pointer" onClick={(d) => abrir({ categoria: c.id, mes: (d as unknown as { numero: number }).numero })} />
              ))}
            </BarChart>
          </Grafico>

          <div className="grid gap-2 lg:col-span-2">
            <Grafico titulo="Solicitado × limite mensal" descricao="Linha tracejada: limite mensal vigente em cada mês.">
              <LineChart data={mensal}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={eixo} />
                <Tooltip formatter={moeda} />
                <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="solicitado" name="Solicitado" stroke="#0f766e" strokeWidth={2} dot={(p) => <circle key={p.index} cx={p.cx} cy={p.cy} r={(p.payload as { acimaDoLimite: boolean }).acimaDoLimite ? 6 : 3} fill={(p.payload as { acimaDoLimite: boolean }).acimaDoLimite ? '#dc2626' : '#0f766e'} />} />
                <Line type="stepAfter" dataKey="limite" name="Limite mensal" stroke="#d97706" strokeDasharray="6 4" dot={false} />
                <ReferenceLine y={0} stroke="transparent" />
              </LineChart>
            </Grafico>
            {mesesAcima.length > 0 && (
              <Aviso nivel="aviso" fonte="IN 334/2026, art. 10, § 8º">
                Solicitado acima do limite em: {mesesAcima.map((m) => m.mes).join(', ')}. {acumula ? AVISO_ACUMULA_NO_ANO : AVISO_EXCEDENTE}
              </Aviso>
            )}
          </div>

          <Grafico titulo="Gasto por beneficiário" altura="h-56">
            <BarChart data={benef} layout="vertical" margin={{ left: 8 }}>
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={eixo} />
              <YAxis type="category" dataKey="nome" width={110} tick={{ fontSize: 12 }} />
              <Tooltip formatter={moeda} />
              <Bar dataKey="valor" name="Gasto" fill="#0f766e" radius={[0, 4, 4, 0]} className="cursor-pointer" onClick={(d) => abrir({ beneficiario: (d as unknown as { chave: string }).chave })} />
            </BarChart>
          </Grafico>

          <Grafico titulo="Situação das despesas (quantidade)" altura="h-64">
            <PieChart>
              <Pie data={status} dataKey="valor" nameKey="nome" outerRadius="80%" onClick={(d) => abrir({ status: (d as unknown as { chave: string }).chave })} className="cursor-pointer">
                {status.map((s) => <Cell key={s.chave} fill={COR_STATUS[s.chave] ?? PALETA[0]} />)}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </Grafico>

          <Grafico titulo="10 prestadores com maior gasto" altura="h-80">
            <BarChart data={prestadores} layout="vertical" margin={{ left: 8 }}>
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={eixo} />
              <YAxis type="category" dataKey="nome" width={130} tick={{ fontSize: 11 }} tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)} />
              <Tooltip formatter={moeda} />
              <Bar dataKey="valor" name="Gasto" fill="#2563eb" radius={[0, 4, 4, 0]} className="cursor-pointer" onClick={(d) => abrir({ prestador: (d as unknown as { chave: string }).chave })} />
            </BarChart>
          </Grafico>
        </div>
      )}
    </>
  )
}

type Aba = 'painel' | 'ano'

/** Relatórios: painel com filtros, o ano mês a mês (gráfico e tabela) e atalho para exportações. */
export default function Relatorios() {
  const [params, setParams] = useSearchParams()
  const aba: Aba = params.get('aba') === 'ano' ? 'ano' : 'painel'
  const ano = Number(params.get('ano')) || new Date().getFullYear()
  const despesas = useDespesas()
  const anos = [...new Set([new Date().getFullYear(), ...(despesas ?? []).map((d) => anoDe(d.competencia))])].sort()
  const ir = (nova: Aba, novoAno = ano) => setParams({ aba: nova, ano: String(novoAno) }, { replace: true })
  const abas: Array<[Aba, string]> = [['painel', 'Painel'], ['ano', 'Ano a ano']]

  return (
    <>
      <Cabecalho titulo="Relatórios" aoLado={aba === 'ano' ? <SeletorAno ano={ano} anos={anos} aoMudar={(a) => ir('ano', a)} /> : undefined} />
      <SeletorPessoa className="-mt-2 mb-4" />
      <div role="tablist" aria-label="Tipo de relatório" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {abas.map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => ir(id)}
            className={`min-h-11 rounded-lg text-sm font-semibold transition ${aba === id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div role="tabpanel">{aba === 'painel' ? <PainelGraficos /> : <RelatorioAno ano={ano} />}</div>
      <Link to="/mais/exportar" className="mt-6 flex min-h-14 items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/5 hover:ring-primary/40">
        <FileDown className="size-6 shrink-0 text-primary" aria-hidden />
        <span className="flex-1"><span className="block font-medium">Exportações e relatório de IR</span><span className="block text-xs text-muted-foreground">Relatório geral, declaração de IR e ZIP de comprovantes</span></span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </>
  )
}

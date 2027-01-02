import { ChevronLeft, ChevronRight, ClipboardCopy, Layers, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Carregando, Folha, Vazio, Valor } from '@/components/comum'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { anoDe, competencia, mesDe, nomeCompetencia } from '@/domain/datas'
import { AVISO_ACUMULA_NO_ANO, AVISO_EXCEDENTE } from '@/domain/limites'
import { daSelecao, FAMILIA, resumoDaSelecao } from '@/domain/titulares'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { gerarObservacao } from '@/domain/observacao'
import { useAdicionais, useConfig, useDependentes, useDespesas, useLimites, useRecebimentos } from '@/data/repositorio'
import { FolhaLimiteMes } from '../config/FolhaLimiteMes'
import { ItemDespesa } from '../despesas/ItemDespesa'

const ROTULO_SITUACAO = { aberto: 'Aberto', solicitado: 'Solicitado', pago: 'Pago' } as const

function vizinho(comp: string, delta: number) {
  const d = new Date(Date.UTC(anoDe(comp), mesDe(comp) - 1 + delta, 1))
  return competencia(d.getUTCFullYear(), d.getUTCMonth() + 1)
}

export function Mes() {
  const { comp = '' } = useParams()
  const navegar = useNavigate()
  const despesas = useDespesas()
  const limites = useLimites()
  const recebimentos = useRecebimentos()
  const adicionais = useAdicionais()
  const dependentes = useDependentes()
  const config = useConfig()
  const acumularNoAno = Boolean(config?.preferencias?.excedenteAcumulaNoAno)
  const [selecao, setSelecao] = useState<Set<string>>(new Set())
  const [modoSelecao, setModoSelecao] = useState(false)
  const [editandoLimite, setEditandoLimite] = useState(false)
  const [obs, setObs] = useState<string | null>(null)
  const toque = useRef<{ x: number; y: number } | null>(null)

  const ano = anoDe(comp)
  const mes = mesDe(comp)
  const p = usePessoas()
  const m = useMemo(() => resumoDaSelecao(despesas ?? [], limites, adicionais, ano, { acumularNoAno, recebimentos }, p.titulares, p.sel).meses[mes - 1], [despesas, limites, adicionais, ano, mes, acumularNoAno, recebimentos, p.titulares, p.sel])
  const doMes = useMemo(() => daSelecao(despesas ?? [], p.sel, p.titulares).filter((d) => d.competencia === comp).sort((a, b) => b.data_despesa.localeCompare(a.data_despesa)), [despesas, comp, p.sel, p.titulares])

  if (!/^\d{4}-\d{2}$/.test(comp)) return <Vazio titulo="Mês inválido" />
  if (!despesas) return <Carregando />

  const ir = (delta: number) => navegar(`/mes/${vizinho(comp, delta)}`, { replace: true })

  return (
    <div
      onTouchStart={(e) => (toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        // deslizar entre os meses (gesto horizontal largo, fora dos cartões de despesa)
        if (!toque.current || (e.target as HTMLElement).closest('li')) return
        const dx = e.changedTouches[0].clientX - toque.current.x
        const dy = e.changedTouches[0].clientY - toque.current.y
        if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) ir(dx < 0 ? 1 : -1)
        toque.current = null
      }}
    >
      {/* voltar ao ano: botão próprio, separado das setas de troca de mês */}
      <Link to={`/?ano=${ano}`} className={buttonVariants({ variant: 'outline', className: 'mb-3 font-semibold tracking-wide uppercase' })}>
        <ChevronLeft aria-hidden /> Voltar para {ano}
      </Link>
      <header className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => ir(-1)} aria-label="Mês anterior"><ChevronLeft /></Button>
        <h1 className="flex-1 text-center text-xl font-bold tracking-wide uppercase">{nomeCompetencia(comp)}</h1>
        <Button variant="outline" size="icon" onClick={() => ir(1)} aria-label="Próximo mês"><ChevronRight /></Button>
      </header>

      <SeletorPessoa className="mb-4 justify-center" />

      <section aria-label="Resumo do mês" className="mb-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm text-muted-foreground">Total gasto ({m.quantidade} nota{m.quantidade === 1 ? '' : 's'})</span>
          <Badge variant="secondary">{ROTULO_SITUACAO[m.situacao]}</Badge>
        </div>
        <Valor v={m.totalGasto} className="block text-3xl font-bold" />
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">{p.varios && p.sel === FAMILIA ? `Limites somados (${p.titulares.length} titulares)` : 'Limite mensal vigente'}</dt><dd className="flex flex-wrap items-center gap-x-2"><Valor v={m.limite} /><button type="button" onClick={() => setEditandoLimite(true)} className="min-h-8 font-medium text-primary underline">Alterar limite</button></dd></div>
          <div><dt className="text-muted-foreground">Reembolsável</dt><dd className="font-semibold text-primary"><Valor v={m.reembolsavel} /></dd></div>
          {acumularNoAno && <div><dt className="text-muted-foreground">Saldo vindo dos meses anteriores</dt><dd><Valor v={m.saldoAnterior} /></dd></div>}
          <div><dt className="text-muted-foreground">{acumularNoAno ? 'Saldo para o próximo mês' : 'Excedente'}</dt><dd><Valor v={m.excedente} /></dd></div>
          {m.adicionalUsado > 0 && <div><dt className="text-muted-foreground">Verba extra usada</dt><dd><Valor v={m.adicionalUsado} /></dd></div>}
          <div><dt className="text-muted-foreground">Solicitado</dt><dd><Valor v={m.solicitado} /></dd></div>
          <div><dt className="text-muted-foreground">Reembolsado</dt><dd><Valor v={m.reembolsado} /></dd></div>
          <div><dt className="text-muted-foreground">Glosado</dt><dd><Valor v={m.glosado} /></dd></div>
        </dl>
        {m.excedente > 0 && <div className="mt-3"><Aviso nivel="aviso">{acumularNoAno ? (m.mes === 12 ? `Saldo que sobra em dezembro não passa para o ano seguinte. ${AVISO_ACUMULA_NO_ANO}` : AVISO_ACUMULA_NO_ANO) : AVISO_EXCEDENTE}</Aviso></div>}
        {m.limite === 0 && <div className="mt-3"><Aviso>Não há limite cadastrado para este mês. Toque em “Alterar limite” para informar.</Aviso></div>}
        {m.adicionalUsado === 0 && m.excedente > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Se a PF liberar verba extra no fim do ano, informe na <Link to={`/?ano=${ano}`} className="font-medium text-primary underline">página de Início</Link> (botão “Aumentar limite”).
          </p>
        )}
      </section>

      <div className="mb-3 flex flex-wrap gap-2">
        <Link to={`/lancar?comp=${comp}`} className={buttonVariants({ className: 'flex-1' })}><Plus aria-hidden /> Lançar neste mês</Link>
        <Link to={`/lote?comp=${comp}`} className={buttonVariants({ variant: 'outline' })}><Layers aria-hidden /> Em lote</Link>
        <Button variant="outline" onClick={() => { setModoSelecao(!modoSelecao); setSelecao(new Set()) }} disabled={doMes.length === 0}>
          <ClipboardCopy aria-hidden /> {modoSelecao ? 'Cancelar' : 'Texto da Observação'}
        </Button>
      </div>
      {modoSelecao && (
        <div className="mb-3">
          <Aviso>
            Marque as despesas do mesmo prestador para gerar o texto do campo Observação do portal (Guia Ilustrado: despesa única ou em lote).
            <Button className="mt-2" disabled={selecao.size === 0} onClick={() => setObs(gerarObservacao(doMes.filter((d) => selecao.has(d.id))))}>Gerar texto ({selecao.size})</Button>
          </Aviso>
        </div>
      )}

      {doMes.length === 0 ? (
        <Vazio titulo="Nenhuma despesa neste mês">Use “Lançar neste mês” ou o botão + para registrar a primeira nota.</Vazio>
      ) : (
        <ul className="grid gap-2" aria-label="Despesas do mês">
          {doMes.map((d) => (
            <ItemDespesa
              key={d.id}
              d={d}
              dependentes={dependentes}
              nomeTitular={p.varios && p.sel === FAMILIA ? p.nomePorId(d.titular_id) : undefined}
              selecionavel={modoSelecao}
              selecionado={selecao.has(d.id)}
              aoSelecionar={(v) => setSelecao((s) => { const n = new Set(s); if (v) n.add(d.id); else n.delete(d.id); return n })}
            />
          ))}
        </ul>
      )}
      <p className="mt-3 text-center text-xs text-muted-foreground">Dica: deslize uma despesa para a esquerda para editar ou excluir. Deslize a tela para trocar de mês.</p>

      {editandoLimite && <FolhaLimiteMes key={comp} comp={comp} aoFechar={() => setEditandoLimite(false)} />}
      <Folha aberta={obs != null} aoFechar={() => setObs(null)} titulo="Texto do campo Observação" descricao="Confira e cole no portal oficial. Base: Guia Ilustrado (regras de preenchimento).">
        <Textarea value={obs ?? ''} onChange={(e) => setObs(e.target.value)} rows={6} className="text-base" />
        <Button onClick={() => { void navigator.clipboard.writeText(obs ?? ''); toast.success('Texto copiado.') }}><ClipboardCopy aria-hidden /> Copiar</Button>
      </Folha>
    </div>
  )
}

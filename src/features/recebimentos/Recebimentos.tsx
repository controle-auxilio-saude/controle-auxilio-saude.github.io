import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, CampoMoeda, Carregando, Folha, Vazio, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { anoDe, formatarData, hojeISO, MESES_CURTOS, nomeCompetencia } from '@/domain/datas'
import { FORMAS_RECEBIMENTO, resumoRecebimentos } from '@/domain/recebimentos'
import type { FormaRecebimento, Recebimento } from '@/domain/tipos'
import { usuarioDoBanco } from '@/data/db'
import { excluir, restaurar, salvar, useDespesas, useRecebimentos } from '@/data/repositorio'
import { Select } from '../despesas/FormDespesa'
import { escolherPessoa, usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { daSelecao, FAMILIA, titularDoRegistro } from '@/domain/titulares'
import { Badge } from '@/components/ui/badge'

function FormRecebimento({ inicial, aoFechar }: { inicial: Recebimento; aoFechar: () => void }) {
  const [r, setR] = useState(inicial)
  const p = usePessoas()
  const idTitular = titularDoRegistro(r, p.titulares)
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!r.valor || r.valor <= 0) return toast.error('Informe o valor recebido.')
    if (!r.data_recebimento) return toast.error('Informe a data do recebimento.')
    await salvar('recebimentos', r)
    toast.success(p.varios ? `Recebimento de ${p.nomePorId(idTitular)} salvo.` : 'Recebimento salvo.')
    // a lista precisa mostrar a pessoa do recebimento
    if (p.varios && p.sel !== FAMILIA && idTitular && p.sel !== idTitular) escolherPessoa(idTitular)
    aoFechar()
  }
  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      {p.varios && (
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">De quem é o recebimento?</span>
          <SeletorPessoa comFamilia={false} rotulo="De quem é o recebimento?" valor={idTitular} aoMudar={(v) => setR({ ...r, titular_id: v })} />
        </div>
      )}
      <Campo rotulo="Valor recebido">{(id) => <CampoMoeda id={id} valor={r.valor || null} aoMudar={(v) => setR({ ...r, valor: v ?? 0 })} autoFocus />}</Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Data do recebimento">{(id) => <Input id={id} type="date" value={r.data_recebimento} onChange={(e) => setR({ ...r, data_recebimento: e.target.value })} required />}</Campo>
        <Campo rotulo="Como recebeu">
          {(id) => (
            <Select id={id} value={r.forma} onChange={(e) => setR({ ...r, forma: e.target.value as FormaRecebimento })}>
              {Object.entries(FORMAS_RECEBIMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          )}
        </Campo>
      </div>
      <Campo rotulo="Referente às despesas de (opcional)" ajuda="Mês das despesas que esse pagamento reembolsou.">
        {(id) => <Input id={id} type="month" value={r.competencia_referencia ?? ''} onChange={(e) => setR({ ...r, competencia_referencia: e.target.value || null })} />}
      </Campo>
      <Campo rotulo="Observações (opcional)">{(id) => <Textarea id={id} rows={2} value={r.observacoes ?? ''} onChange={(e) => setR({ ...r, observacoes: e.target.value || null })} placeholder="Ex.: nº do reembolso, rubrica do contracheque" />}</Campo>
      <Button type="submit" size="lg">Salvar recebimento</Button>
    </form>
  )
}

export default function Recebimentos() {
  const recebimentos = useRecebimentos()
  const despesas = useDespesas()
  const [editando, setEditando] = useState<Recebimento | null>(null)
  const anos = useMemo(() => [...new Set([new Date().getFullYear(), ...recebimentos.map((r) => anoDe(r.data_recebimento))])].sort((a, b) => b - a), [recebimentos])
  const [ano, setAno] = useState(new Date().getFullYear())
  const p = usePessoas()
  const daPessoa = useMemo(() => daSelecao(recebimentos, p.sel, p.titulares), [recebimentos, p.sel, p.titulares])
  const resumo = useMemo(() => resumoRecebimentos(daPessoa, daSelecao(despesas ?? [], p.sel, p.titulares), ano), [daPessoa, despesas, ano, p.sel, p.titulares])
  const doAno = daPessoa.filter((r) => anoDe(r.data_recebimento) === ano)
  const novo = (): Recebimento => ({ id: crypto.randomUUID(), user_id: usuarioDoBanco(), titular_id: p.titularParaLancar, data_recebimento: hojeISO(), valor: 0, forma: 'contracheque', competencia_referencia: null, observacoes: null })

  if (!despesas) return <Carregando />

  return (
    <>
      <Cabecalho titulo="Valores recebidos" subtitulo="Registre o que você recebeu do auxílio-saúde: valor, data e forma." acoes={<Button onClick={() => setEditando(novo())}><Plus aria-hidden /> Novo</Button>} />

      <SeletorPessoa className="mb-4" />
      <div className="mb-4 flex items-center gap-2">
        <label htmlFor="ano-receb" className="text-sm">Ano</label>
        <Select id="ano-receb" className="w-32" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          {anos.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
      </div>

      <section aria-label="Resumo dos recebimentos" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/5"><p className="text-xs text-muted-foreground">Recebido em {ano}</p><Valor v={resumo.total} className="text-lg font-semibold" /></div>
        {resumo.porForma.map((f) => (
          <div key={f.forma} className="rounded-xl bg-card p-3 ring-1 ring-foreground/5"><p className="text-xs text-muted-foreground">{f.rotulo}</p><Valor v={f.valor} className="text-lg font-semibold" /></div>
        ))}
      </section>

      {resumo.total > 0 && resumo.diferenca !== 0 && (
        <div className="mb-4">
          <Aviso nivel="info">
            Nas despesas de {ano}, o "valor reembolsado" informado soma <Valor v={resumo.reembolsadoNasDespesas} />. A diferença para o recebido é <Valor v={resumo.diferenca} />. Pode ser pagamento de outro mês ou reembolso ainda não marcado nas despesas.
          </Aviso>
        </div>
      )}

      {resumo.total > 0 && (
        <div className="mb-4 grid grid-cols-6 gap-1 text-center text-xs sm:grid-cols-12" aria-label="Recebido por mês">
          {resumo.porMes.map((v, i) => (
            <div key={i} className="rounded-lg bg-muted/50 p-1">
              <span className="block text-muted-foreground">{MESES_CURTOS[i]}</span>
              <span className="tabular-nums">{v ? v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '—'}</span>
            </div>
          ))}
        </div>
      )}

      {doAno.length === 0 ? (
        <Vazio titulo={`Nenhum recebimento em ${ano}`}>Toque em "Novo" para registrar um pagamento recebido.</Vazio>
      ) : (
        <ul className="grid gap-2" aria-label="Recebimentos">
          {doAno.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/5">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-medium"><span><Valor v={r.valor} /> · {FORMAS_RECEBIMENTO[r.forma]}</span>{p.varios && p.sel === FAMILIA && <Badge variant="outline" className="border-primary/50 text-[11px] text-primary">{p.nomePorId(r.titular_id)}</Badge>}</p>
                <p className="truncate text-xs text-muted-foreground">
                  Recebido em {formatarData(r.data_recebimento)}
                  {r.competencia_referencia && ` · ref. ${nomeCompetencia(r.competencia_referencia)}`}
                  {r.observacoes && ` · ${r.observacoes}`}
                </p>
              </div>
              <Button variant="ghost" size="icon" aria-label={`Editar recebimento de ${formatarData(r.data_recebimento)}`} onClick={() => setEditando(r)}><Pencil /></Button>
              <Button variant="ghost" size="icon" aria-label={`Excluir recebimento de ${formatarData(r.data_recebimento)}`} onClick={async () => {
                await excluir('recebimentos', r.id)
                toast('Recebimento excluído', { action: { label: 'Desfazer', onClick: () => void restaurar('recebimentos', r.id) } })
              }}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}

      <Folha aberta={editando != null} aoFechar={() => setEditando(null)} titulo={editando?.valor ? 'Editar recebimento' : 'Novo recebimento'}>
        {editando && <FormRecebimento key={editando.id} inicial={editando} aoFechar={() => setEditando(null)} />}
      </Folha>
    </>
  )
}

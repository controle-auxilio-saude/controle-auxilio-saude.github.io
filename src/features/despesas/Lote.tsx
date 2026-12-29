import { ClipboardCopy, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, CampoMoeda, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIAS, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { competenciaDe, hojeISO, nomeCompetencia } from '@/domain/datas'
import { erroCpfCnpj, formatarCpfCnpj } from '@/domain/documentos'
import { somar } from '@/domain/dinheiro'
import { novaDespesa } from '@/domain/fabrica'
import { gerarObservacao } from '@/domain/observacao'
import { resolverBeneficiario, salvarVarios } from '@/data/repositorio'
import type { ValorBeneficiario } from '@/domain/parentesco'
import { SelectBeneficiario } from './SeletorBeneficiario'
import { usuarioDoBanco } from '@/data/db'
import { Select } from './FormDespesa'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'

interface Linha { data: string; valor: number | null; doc: string }

/**
 * Lançamento em lote: várias notas do mesmo mês e do mesmo prestador (Guia Ilustrado:
 * "Despesas em Lote — múltiplos recibos do mesmo prestador").
 */
export default function Lote() {
  const [params] = useSearchParams()
  const comp = params.get('comp') ?? competenciaDe(hojeISO())
  const navegar = useNavigate()
  const [categoria, setCategoria] = useState<CategoriaId>('fisioterapia')
  const [subcategoria, setSub] = useState(subcategoriasDa('fisioterapia')[0].id)
  const [prestador, setPrestador] = useState('')
  const [doc, setDoc] = useState('')
  const [benef, setBenef] = useState<ValorBeneficiario>('titular')
  const [linhas, setLinhas] = useState<Linha[]>([{ data: `${comp}-01`, valor: null, doc: '' }])
  const [chave, setChave] = useState(0)
  const p = usePessoas()
  const [paraQuem, setParaQuem] = useState<string | null>(null)
  const titularId = paraQuem ?? p.titularParaLancar

  const montar = (beneficiarioId: string | null = null) => {
    const lote = crypto.randomUUID()
    const uid = usuarioDoBanco()
    return linhas.filter((l) => l.valor).map((l) => novaDespesa({ user_id: uid, data_despesa: l.data, competencia: comp, valor_pago: l.valor!, numero_documento: l.doc || null, categoria, subcategoria, prestador_nome: prestador || null, prestador_doc: doc || null, beneficiario_id: beneficiarioId, titular_id: titularId, lote_id: lote }))
  }

  return (
    <>
      <Cabecalho titulo="Lançamento em lote" subtitulo={`${nomeCompetencia(comp)} · várias notas do mesmo prestador`} voltar={`/mes/${comp}`} />
      <div className="grid gap-4">
        {p.varios && (
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Lançar para</span>
            <SeletorPessoa comFamilia={false} rotulo="Lançar para" valor={titularId} aoMudar={setParaQuem} />
          </div>
        )}
        <div className="grid gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/5 sm:grid-cols-2">
          <Campo rotulo="Categoria">{(id) => <Select id={id} value={categoria} onChange={(e) => { const c = e.target.value as CategoriaId; setCategoria(c); setSub(subcategoriasDa(c)[0].id) }}>{CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select>}</Campo>
          <Campo rotulo="Tipo (linha da Matriz)">{(id) => <Select id={id} value={subcategoria} onChange={(e) => setSub(e.target.value)}>{subcategoriasDa(categoria).map((s) => <option key={s.id} value={s.id}>{s.despesa}</option>)}</Select>}</Campo>
          <Campo rotulo="Prestador">{(id) => <Input id={id} value={prestador} onChange={(e) => setPrestador(e.target.value)} />}</Campo>
          <Campo rotulo="CPF/CNPJ" erro={erroCpfCnpj(doc)}>{(id) => <Input id={id} inputMode="numeric" autoComplete="off" maxLength={18} aria-invalid={Boolean(erroCpfCnpj(doc))} value={doc} onChange={(e) => setDoc(formatarCpfCnpj(e.target.value))} />}</Campo>
          <Campo rotulo="De quem é?">{(id) => <SelectBeneficiario id={id} valor={benef} aoMudar={setBenef} />}</Campo>
        </div>

        <ul className="grid gap-2" key={chave}>
          {linhas.map((l, i) => (
            <li key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/5 sm:grid-cols-[10rem_1fr_1fr_auto]">
              <Campo rotulo={`Data ${i + 1}`}>{(id) => <Input id={id} type="date" value={l.data} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, data: e.target.value } : x)))} />}</Campo>
              <Campo rotulo="Valor">{(id) => <CampoMoeda id={id} valor={l.valor} aoMudar={(v) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, valor: v } : x)))} />}</Campo>
              <div className="col-span-2 sm:col-span-1"><Campo rotulo="Nº do documento">{(id) => <Input id={id} value={l.doc} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, doc: e.target.value } : x)))} />}</Campo></div>
              <Button variant="ghost" size="icon" aria-label={`Remover linha ${i + 1}`} onClick={() => { setLinhas(linhas.filter((_, j) => j !== i)); setChave(chave + 1) }} disabled={linhas.length === 1}><Trash2 /></Button>
            </li>
          ))}
        </ul>
        <Button variant="outline" onClick={() => setLinhas([...linhas, { ...linhas[linhas.length - 1], valor: linhas[linhas.length - 1].valor, doc: '' }])}><Plus aria-hidden /> Adicionar nota</Button>
        <p className="text-right">Total do lote: <Valor v={somar(linhas.map((l) => l.valor))} className="font-semibold" /></p>
        <Aviso fonte="Guia Ilustrado — Despesa única × despesas em lote">No portal, no lote, informe a data e o nº do documento mais recentes, o valor total e detalhe cada documento no campo Observação.</Aviso>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" className="flex-1" disabled={!linhas.some((l) => l.valor) || Boolean(erroCpfCnpj(doc))} onClick={async () => {
            const ds = montar(await resolverBeneficiario(benef))
            await salvarVarios('despesas', ds)
            toast.success(`${ds.length} despesas lançadas.`)
            navegar(`/mes/${comp}`)
          }}>Salvar lote</Button>
          <Button size="lg" variant="outline" disabled={!linhas.some((l) => l.valor)} onClick={() => { void navigator.clipboard.writeText(gerarObservacao(montar())); toast.success('Texto da Observação copiado.') }}><ClipboardCopy aria-hidden /> Copiar Observação</Button>
        </div>
      </div>
    </>
  )
}

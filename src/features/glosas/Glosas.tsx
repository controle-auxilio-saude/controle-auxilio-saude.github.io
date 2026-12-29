import { FileDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, Carregando, Folha, Vazio, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getCategoria, getSubcategoria } from '@/domain/categorias'
import { formatarData } from '@/domain/datas'
import { GLOSA_DESCRICAO, GLOSA_O_QUE_E, ORDEM_STATUS, STATUS } from '@/domain/status'
import type { Despesa } from '@/domain/tipos'
import { useDependentes, useDespesas, usePerfil } from '@/data/repositorio'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { daSelecao } from '@/domain/titulares'
import { baixar } from '@/lib/export/relatorio'
import { gerarRecursoPdf } from '@/lib/export/recurso'
import { formatarBRL } from '@/domain/dinheiro'

export default function Glosas() {
  const despesas = useDespesas()
  const dependentes = useDependentes()
  const perfil = usePerfil()
  const [sel, setSel] = useState<Despesa | null>(null)
  const pessoas = usePessoas()
  if (!despesas) return <Carregando />
  const glosadas = daSelecao(despesas, pessoas.sel, pessoas.titulares).filter((d) => d.glosa).sort((a, b) => b.data_despesa.localeCompare(a.data_despesa))
  const nomeBenef = (d: Despesa) => (d.beneficiario_id ? (dependentes.find((x) => x.id === d.beneficiario_id)?.nome ?? 'Dependente') : pessoas.varios ? pessoas.nomePorId(d.titular_id) : (perfil?.nome ?? 'Titular'))

  return (
    <>
      <Cabecalho titulo="Glosas e recursos" voltar="/mais" />
      <SeletorPessoa className="-mt-2 mb-4" />
      <Aviso fonte="Guia de Glosa; Comunicado de Fases">{GLOSA_O_QUE_E} {GLOSA_DESCRICAO}</Aviso>

      <h2 className="mt-6 mb-2 font-semibold">Despesas glosadas</h2>
      {glosadas.length === 0 ? (
        <Vazio titulo="Nenhuma glosa registrada">Ao registrar uma glosa na despesa (seção Reembolso e situação), ela aparece aqui.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {glosadas.map((d) => (
            <li key={d.id} className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/despesa/${d.id}`} className="font-medium text-primary hover:underline">{d.prestador_nome || getCategoria(d.categoria).nome}</Link>
                  <p className="text-xs text-muted-foreground">{formatarData(d.data_despesa)} · {nomeBenef(d)} · glosa {d.glosa}</p>
                </div>
                <Valor v={d.valor_glosado} className="font-semibold text-destructive" />
              </div>
              <p className="mt-1 text-sm"><span className="text-muted-foreground">Motivo:</span> {d.motivo_glosa || 'não informado'}</p>
              <Button className="mt-2" variant="outline" onClick={() => setSel(d)}><FileDown aria-hidden /> Gerar justificativa em PDF</Button>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-6 mb-2 font-semibold">Fases da solicitação</h2>
      <dl className="grid gap-2">
        {ORDEM_STATUS.filter((s) => s !== 'lancado').map((s) => (
          <div key={s} className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
            <dt className="font-medium">{STATUS[s].rotulo}</dt>
            <dd className="text-sm text-muted-foreground">{STATUS[s].descricao}</dd>
          </div>
        ))}
        <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/5">
          <dt className="font-medium">Motivo da glosa</dt>
          <dd className="text-sm text-muted-foreground">{GLOSA_DESCRICAO}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">Fonte: Comunicado "Fases das Solicitações de Reembolso". Recurso: elaborar a justificativa em PDF e anexar na solicitação (ícone de documento → "Regularizar situação").</p>

      {sel && <FolhaRecurso d={sel} beneficiario={nomeBenef(sel)} solicitante={perfil?.nome ?? ''} aoFechar={() => setSel(null)} />}
    </>
  )
}

function FolhaRecurso({ d, beneficiario, solicitante, aoFechar }: { d: Despesa; beneficiario: string; solicitante: string; aoFechar: () => void }) {
  const [just, setJust] = useState('')
  const [docs, setDocs] = useState('Nota fiscal; comprovante de pagamento')
  const [pedido, setPedido] = useState(`Solicito a reanálise do valor glosado de ${formatarBRL(d.valor_glosado)}.`)
  const [local, setLocal] = useState('')
  const [nome, setNome] = useState(solicitante)
  return (
    <Folha aberta aoFechar={aoFechar} titulo="Justificativa – recurso de glosa" descricao="Estrutura do Guia de Glosa (Passo 4). Mantenha uma página e confira o tamanho (limite do portal: 2 MB)." larga>
      <div className="grid gap-3">
        <Campo rotulo="Justificativa (fatos, datas, valores, documentos)">{(id) => <Textarea id={id} rows={5} value={just} onChange={(e) => setJust(e.target.value)} />}</Campo>
        <Campo rotulo="Documentos anexos">{(id) => <Input id={id} value={docs} onChange={(e) => setDocs(e.target.value)} />}</Campo>
        <Campo rotulo="Pedido">{(id) => <Input id={id} value={pedido} onChange={(e) => setPedido(e.target.value)} />}</Campo>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Local (cidade)">{(id) => <Input id={id} value={local} onChange={(e) => setLocal(e.target.value)} />}</Campo>
          <Campo rotulo="Nome do solicitante">{(id) => <Input id={id} value={nome} onChange={(e) => setNome(e.target.value)} />}</Campo>
        </div>
        <Button size="lg" disabled={!just.trim()} onClick={() => {
          const tipo = d.subcategoria ? getSubcategoria(d.subcategoria).despesa : getCategoria(d.categoria).nome
          const blob = gerarRecursoPdf(d, { beneficiario, tipo, justificativa: just, documentos: docs, pedido, local: local || '________', solicitante: nome })
          baixar(blob, `Justificativa_Reembolso_${d.numero_reembolso || d.id.slice(0, 8)}.pdf`)
          if (blob.size > 2 * 1024 * 1024) toast.warning('O PDF passou de 2 MB. Reduza o texto.')
          else toast.success('PDF gerado.')
        }}><FileDown aria-hidden /> Gerar PDF</Button>
      </div>
    </Folha>
  )
}

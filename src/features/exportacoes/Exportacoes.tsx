import { Download, FileArchive } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Carregando, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { CATEGORIAS, type CategoriaId } from '@/domain/categorias'
import { anoDe, MESES } from '@/domain/datas'
import { AVISO_IRPF, AVISO_NATUREZA, relatorioIR } from '@/domain/irpf'
import { filtrar, nomeCategoria, reembolsadoDosRecebidos, totais, type Filtros } from '@/domain/painel'
import { banco } from '@/data/db'
import { useConfig, useDependentes, useDespesas, usePerfil, useRecebimentos, useTitular } from '@/data/repositorio'
import { obterArquivo } from '@/data/sync'
import { baixar, exportar, type Formato } from '@/lib/export/relatorio'
import { Select } from '../despesas/FormDespesa'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { daSelecao, doTitular, FAMILIA, ordenarTitulares } from '@/domain/titulares'
import type { Despesa } from '@/domain/tipos'

const FORMATOS: Array<[Formato, string]> = [['xlsx', 'Excel'], ['pdf', 'PDF'], ['docx', 'Word'], ['csv', 'CSV']]

export default function Exportacoes() {
  const despesas = useDespesas()
  const dependentes = useDependentes()
  const perfil = usePerfil()
  const titular = useTitular()
  const config = useConfig()
  const recebimentos = useRecebimentos()
  const [f, setF] = useState<Filtros>({ ano: new Date().getFullYear() })
  const [anoIR, setAnoIR] = useState<number | null>(null)
  const [gerando, setGerando] = useState(false)
  const ano = anoIR ?? config?.ano_base_ir ?? new Date().getFullYear()
  const p = usePessoas()
  // nome completo para os arquivos: o do titular; no principal sem nome, o do perfil
  const nomeCompleto = (id: string | null | undefined) => {
    const t = p.titulares.find((x) => x.id === id) ?? ordenarTitulares(p.titulares)[0]
    return t?.nome?.trim() || (t && t.id !== p.titulares[0]?.id ? p.nome(t) : perfil?.nome || 'Titular')
  }
  const nomeTitular = p.varios ? (p.sel === FAMILIA ? (d: Despesa) => nomeCompleto(d.titular_id) : nomeCompleto(p.sel)) : perfil?.nome || 'Titular'
  const despesasP = useMemo(() => daSelecao(despesas ?? [], p.sel, p.titulares), [despesas, p.sel, p.titulares])
  const recebimentosP = useMemo(() => daSelecao(recebimentos, p.sel, p.titulares), [recebimentos, p.sel, p.titulares])

  // relatório de IR é sempre de um titular (o reembolso é declarado por quem recebe)
  const [titularIR, setTitularIR] = useState<string | null>(null)
  const idIR = titularIR ?? p.titularParaLancar
  const tIR = p.titulares.find((t) => t.id === idIR) ?? titular
  const lista = useMemo(() => filtrar(despesasP, f), [despesasP, f])
  const ir = useMemo(
    () => relatorioIR(doTitular(despesas ?? [], idIR, p.titulares), ano, { nome: nomeCompleto(idIR), cpf: tIR?.cpf ?? null }, dependentes, config, doTitular(recebimentos, idIR, p.titulares)),
    [despesas, ano, idIR, tIR, dependentes, config, recebimentos, p.titulares], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const anos = [...new Set([new Date().getFullYear(), ...(despesas ?? []).map((d) => anoDe(d.competencia))])].sort()
  if (!despesas) return <Carregando />

  const descricao = [f.ano ? `Ano: ${f.ano}` : 'Todos os anos', f.mes ? `Mês: ${MESES[f.mes - 1]}` : '', f.categoria ? `Categoria: ${nomeCategoria(f.categoria)}` : ''].filter(Boolean)

  async function geral(fmt: Formato) {
    const { relatorioGeral } = await import('@/lib/export/relatorios')
    await exportar(relatorioGeral(lista, p.varios ? [`Pessoa: ${p.nomeDaSelecao}`, ...descricao] : descricao, dependentes, nomeTitular, reembolsadoDosRecebidos(recebimentosP, f)), fmt)
  }
  async function exportarIR(fmt: Formato) {
    const { relatorioIRArquivo } = await import('@/lib/export/relatorios')
    await exportar(relatorioIRArquivo(ir), fmt)
  }
  async function zip() {
    setGerando(true)
    const { pacoteComprovantes } = await import('@/lib/export/zip')
    const anexos = (await banco().anexos.toArray()).filter((a) => !a.deleted)
    const r = await pacoteComprovantes(lista, anexos, dependentes, nomeTitular, obterArquivo)
    setGerando(false)
    if (r.incluidos === 0) return toast.error('Nenhum comprovante anexado nas despesas filtradas.')
    baixar(r.blob, `comprovantes-${f.ano ?? 'todos'}.zip`)
    toast.success(`${r.incluidos} arquivo(s) no ZIP${r.faltando ? `; ${r.faltando} indisponível(is) offline` : ''}.`)
  }

  return (
    <>
      <Cabecalho titulo="Exportações" voltar="/mais" />
      <SeletorPessoa className="-mt-2 mb-4" />

      <section className="mb-6 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
        <h2 className="mb-3 font-semibold">Relatório geral</h2>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Select aria-label="Ano" value={f.ano ?? ''} onChange={(e) => setF({ ...f, ano: Number(e.target.value) || undefined })}>
            <option value="">Todos os anos</option>
            {anos.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
          <Select aria-label="Mês" value={f.mes ?? ''} onChange={(e) => setF({ ...f, mes: Number(e.target.value) || undefined })}>
            <option value="">Todos os meses</option>
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </Select>
          <Select aria-label="Categoria" value={f.categoria ?? ''} onChange={(e) => setF({ ...f, categoria: (e.target.value || undefined) as CategoriaId | undefined })}>
            <option value="">Todas as categorias</option>
            {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Select>
          <Select aria-label="Beneficiário" value={f.beneficiario ?? ''} onChange={(e) => setF({ ...f, beneficiario: e.target.value || undefined })}>
            <option value="">Todos</option>
            <option value="titular">Titular</option>
            {dependentes.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
          </Select>
        </div>
        <p className="mb-3 text-sm">{lista.length} despesas · gasto <Valor v={totais(lista).gasto} className="font-semibold" /> · reembolsado <Valor v={totais(lista, reembolsadoDosRecebidos(recebimentosP, f)).reembolsado} /></p>
        <div className="flex flex-wrap gap-2">
          {FORMATOS.map(([fmt, r]) => <Button key={fmt} variant="outline" disabled={!lista.length} onClick={() => void geral(fmt)}><Download aria-hidden /> {r}</Button>)}
          <Button variant="outline" disabled={!lista.length || gerando} onClick={() => void zip()}><FileArchive aria-hidden /> {gerando ? 'Gerando…' : 'Pacote de comprovantes (ZIP)'}</Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">No ZIP, os anexos são renomeados no padrão AAAA-MM_beneficiario_categoria_prestador_valor.</p>
      </section>

      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
        <h2 className="mb-1 font-semibold">Relatório para a Declaração de IR</h2>
        <p className="mb-3 text-sm text-muted-foreground">Por beneficiário e por prestador: valor pago, reembolsado pelo auxílio e líquido (pago − reembolsado).</p>
        {p.varios && (
          <div className="mb-3 grid gap-1.5">
            <span className="text-sm font-medium">Titular da declaração</span>
            <SeletorPessoa comFamilia={false} rotulo="Titular da declaração" valor={idIR} aoMudar={setTitularIR} />
          </div>
        )}
        <label className="mb-3 flex items-center gap-2 text-sm">Ano-base
          <Select className="w-32" value={ano} onChange={(e) => setAnoIR(Number(e.target.value))}>{anos.map((a) => <option key={a} value={a}>{a}</option>)}</Select>
        </label>
        <div className="mb-3 overflow-x-auto rounded-xl ring-1 ring-foreground/5">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-muted text-left"><tr>{['Beneficiário', 'CPF', 'Pago', 'Reembolsado', 'Líquido'].map((c) => <th key={c} className="p-2 font-medium">{c}</th>)}</tr></thead>
            <tbody>
              {ir.beneficiarios.map((b) => (
                <tr key={b.id ?? 'tit'} className="border-t">
                  <td className="p-2">{b.nome} <span className="text-xs text-muted-foreground">({b.tipo})</span></td>
                  <td className="p-2">{b.cpf || '—'}</td>
                  <td className="p-2 text-right"><Valor v={b.pago} /></td>
                  <td className="p-2 text-right"><Valor v={b.reembolsado} /></td>
                  <td className="p-2 text-right"><Valor v={b.liquido} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 font-semibold"><tr><td className="p-2" colSpan={2}>Total</td><td className="p-2 text-right"><Valor v={ir.pago} /></td><td className="p-2 text-right"><Valor v={ir.reembolsado} /></td><td className="p-2 text-right"><Valor v={ir.liquido} /></td></tr></tfoot>
          </table>
        </div>
        <p className="mb-3 text-sm">Total recebido de auxílio-saúde em {ano}: <Valor v={ir.totalAuxilioRecebido} className="font-semibold" /> <span className="text-xs text-muted-foreground">(pelos Valores recebidos, quando cadastrados)</span></p>
        <div className="mb-3 grid gap-2">
          <Aviso nivel="aviso">{AVISO_NATUREZA}</Aviso>
          <Aviso nivel="aviso">Dedutibilidade e códigos do IRPF: {AVISO_IRPF} Itens não conferidos aparecem como "verificar". Ajuste a tabela em Configurações.</Aviso>
        </div>
        <div className="flex flex-wrap gap-2">
          {FORMATOS.filter(([x]) => x !== 'csv').map(([fmt, r]) => <Button key={fmt} variant="outline" disabled={!ir.beneficiarios.length} onClick={() => void exportarIR(fmt)}><Download aria-hidden /> {r}</Button>)}
        </div>
      </section>
    </>
  )
}

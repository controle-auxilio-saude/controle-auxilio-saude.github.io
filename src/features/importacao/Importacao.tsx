import { Download, FileUp, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Valor } from '@/components/comum'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIAS, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { formatarData } from '@/domain/datas'
import { somar } from '@/domain/dinheiro'
import { salvar, salvarVarios, useDependentes, useDespesas, useModelos } from '@/data/repositorio'
import { usuarioDoBanco } from '@/data/db'
import { baixar } from '@/lib/export/relatorio'
import { gerarModelo, lerArquivo } from '@/lib/import/arquivos'
import { usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { CAMPOS, detectarMapeamento, montarDespesas, type Campo, type LinhaImportada, type Mapeamento, type Tabela } from '@/lib/import/importar'
import { Select } from '../despesas/FormDespesa'

const PASSOS = ['Arquivo', 'Colunas', 'Categorias', 'Revisão']

export default function Importacao() {
  const [passo, setPasso] = useState(0)
  const [nome, setNome] = useState('')
  const [tabela, setTabela] = useState<Tabela | null>(null)
  const [mapa, setMapa] = useState<Mapeamento>({})
  const [linhas, setLinhas] = useState<LinhaImportada[]>([])
  const [ignorar, setIgnorar] = useState<Set<number>>(new Set())
  const [nomeModelo, setNomeModelo] = useState('')
  const pessoas = usePessoas()
  const [paraQuem, setParaQuem] = useState<string | null>(null)
  const titularId = paraQuem ?? pessoas.titularParaLancar
  const dependentes = useDependentes()
  const existentes = useDespesas()
  const modelos = useModelos()
  const navegar = useNavigate()

  async function abrir(f: File | undefined) {
    if (!f) return
    try {
      const t = await lerArquivo(f)
      if (!t.linhas.length) return toast.error('Não encontrei linhas com dados no arquivo.')
      setNome(f.name)
      setTabela(t)
      // usa um modelo salvo se os cabeçalhos baterem; senão, detecção automática
      const salvo = modelos.find((m) => Object.keys(m.mapeamento).every((k) => t.cabecalhos.includes(m.mapeamento[k])))
      if (salvo) {
        const mm: Mapeamento = {}
        for (const [campo, cab] of Object.entries(salvo.mapeamento)) mm[campo as Campo] = t.cabecalhos.indexOf(cab)
        setMapa(mm)
        toast.info(`Modelo de mapeamento "${salvo.nome}" aplicado.`)
      } else setMapa(detectarMapeamento(t.cabecalhos))
      setPasso(1)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível ler o arquivo.')
    }
  }

  const processar = () => {
    if (!tabela) return
    const r = montarDespesas(tabela, mapa, { userId: usuarioDoBanco(), dependentes, existentes: existentes ?? [] })
    setLinhas(r)
    // duplicatas começam desmarcadas; o usuário decide se importa
    setIgnorar(new Set(r.flatMap((l, i) => (l.duplicata ? [i] : []))))
    setPasso(2)
  }

  const editar = (i: number, cat: CategoriaId) =>
    setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, confianca: 'alta', despesa: { ...l.despesa, categoria: cat, subcategoria: subcategoriasDa(cat)[0]?.id ?? null } } : l)))

  const validas = useMemo(() => linhas.filter((l, i) => !ignorar.has(i) && !l.erros.some((e) => e.startsWith('Data') || e.startsWith('Valor'))), [linhas, ignorar])

  async function salvarTudo() {
    await salvarVarios('despesas', validas.map((l) => ({ ...l.despesa, titular_id: titularId })))
    toast.success(`${validas.length} despesas importadas${pessoas.varios ? ` para ${pessoas.nomePorId(titularId)}` : ''}.`)
    navegar('/')
  }

  return (
    <>
      <Cabecalho titulo="Importar despesas" subtitulo="Excel (.xlsx, .xls), CSV ou Word (.docx)" voltar="/mais" />
      {pessoas.varios && (
        <div className="mb-4 grid gap-1.5">
          <span className="text-sm font-medium">Importar para</span>
          <SeletorPessoa comFamilia={false} rotulo="Importar para" valor={titularId} aoMudar={setParaQuem} />
        </div>
      )}
      <ol className="mb-4 flex gap-1 text-xs" aria-label="Passos">
        {PASSOS.map((p, i) => (
          <li key={p} aria-current={i === passo ? 'step' : undefined} className={`flex-1 rounded-full px-2 py-1 text-center ${i === passo ? 'bg-primary text-primary-foreground' : i < passo ? 'bg-primary/20' : 'bg-muted'}`}>{i + 1}. {p}</li>
        ))}
      </ol>

      {passo === 0 && (
        <div className="grid gap-4">
          <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center hover:border-primary">
            <FileUp className="size-8 text-primary" aria-hidden />
            <span className="font-medium">Escolher arquivo</span>
            <span className="text-sm text-muted-foreground">.xlsx, .xls, .csv ou .docx (tabelas do Word ou texto com data e valor em R$)</span>
            <input type="file" accept=".xlsx,.xls,.csv,.docx" className="sr-only" onChange={(e) => void abrir(e.target.files?.[0])} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => baixar(gerarModelo(false), 'modelo-despesas-auxilio-saude.xlsx')}><Download aria-hidden /> Baixar modelo de planilha</Button>
            <Button variant="ghost" onClick={() => baixar(gerarModelo(true), 'modelo-com-20-exemplos-ficticios.xlsx')}>Modelo com 20 exemplos fictícios</Button>
          </div>
        </div>
      )}

      {passo === 1 && tabela && (
        <div className="grid gap-4">
          <p className="text-sm">{nome}: {tabela.linhas.length} linhas. Confira a coluna de cada campo (detectada pelo cabeçalho).</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(CAMPOS) as Campo[]).map((c) => (
              <label key={c} className="grid gap-1 text-sm">
                <span className="font-medium">{CAMPOS[c].rotulo}{CAMPOS[c].obrigatorio && ' *'}</span>
                <Select value={mapa[c] ?? ''} onChange={(e) => setMapa({ ...mapa, [c]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">(não usar)</option>
                  {tabela.cabecalhos.map((h, i) => <option key={i} value={i}>{h || `Coluna ${i + 1}`}</option>)}
                </Select>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed p-3">
            <label className="grid flex-1 gap-1 text-sm">
              Salvar este mapeamento como modelo (opcional)
              <Input value={nomeModelo} onChange={(e) => setNomeModelo(e.target.value)} placeholder="Ex.: Planilha do banco" />
            </label>
            <Button variant="outline" disabled={!nomeModelo} onClick={async () => {
              const m: Record<string, string> = {}
              for (const [k, v] of Object.entries(mapa)) if (v != null) m[k] = tabela.cabecalhos[v]
              await salvar('modelos_mapeamento', { id: crypto.randomUUID(), user_id: usuarioDoBanco(), nome: nomeModelo, mapeamento: m })
              toast.success('Modelo salvo.')
            }}><Save aria-hidden /> Salvar modelo</Button>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setPasso(0)}>Voltar</Button>
            <Button className="flex-1" disabled={mapa.data == null || mapa.valor == null} onClick={processar}>Continuar</Button>
          </div>
        </div>
      )}

      {passo === 2 && (
        <div className="grid gap-3">
          <Aviso>Categoria sugerida por palavras-chave (ex.: "drogaria" → Medicamentos; "academia" → Atividade física). Confira as de confiança média ou baixa.</Aviso>
          <ul className="grid gap-2">
            {linhas.map((l, i) => (
              <li key={i} className="grid gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/5 sm:grid-cols-[1fr_16rem] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{l.despesa.prestador_nome || l.despesa.observacoes || `Linha ${l.linha}`}</p>
                  <p className="text-xs text-muted-foreground">{formatarData(l.despesa.data_despesa)} · <Valor v={l.despesa.valor_pago} /> · <Badge variant={l.confianca === 'alta' ? 'default' : l.confianca === 'media' ? 'secondary' : 'destructive'} className="text-[10px]">confiança {l.confianca}</Badge></p>
                </div>
                <Select aria-label={`Categoria da linha ${l.linha}`} value={l.despesa.categoria} onChange={(e) => editar(i, e.target.value as CategoriaId)}>
                  {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </Select>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setPasso(1)}>Voltar</Button>
            <Button className="flex-1" onClick={() => setPasso(3)}>Revisar</Button>
          </div>
        </div>
      )}

      {passo === 3 && (
        <div className="grid gap-3">
          <p className="text-sm">{validas.length} de {linhas.length} linhas serão salvas · total <Valor v={somar(validas.map((l) => l.despesa.valor_pago))} className="font-semibold" /></p>
          <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/5">
            <table className="w-full min-w-[40rem] bg-card text-sm">
              <thead className="bg-muted text-left"><tr>{['Importar', 'Linha', 'Data', 'Valor', 'Prestador', 'Categoria', 'Problemas'].map((c) => <th key={c} className="p-2 font-medium">{c}</th>)}</tr></thead>
              <tbody>
                {linhas.map((l, i) => {
                  const bloqueada = l.erros.some((e) => e.startsWith('Data') || e.startsWith('Valor'))
                  return (
                    <tr key={i} className={`border-t ${l.duplicata || bloqueada ? 'bg-destructive/5' : ''}`}>
                      <td className="p-2"><input type="checkbox" className="size-5" aria-label={`Importar linha ${l.linha}`} disabled={bloqueada} checked={!bloqueada && !ignorar.has(i)} onChange={(e) => setIgnorar((s) => { const n = new Set(s); if (e.target.checked) n.delete(i); else n.add(i); return n })} /></td>
                      <td className="p-2">{l.linha}</td>
                      <td className="p-2">{formatarData(l.despesa.data_despesa)}</td>
                      <td className="p-2 text-right"><Valor v={l.despesa.valor_pago} /></td>
                      <td className="p-2">{l.despesa.prestador_nome}</td>
                      <td className="p-2">{CATEGORIAS.find((c) => c.id === l.despesa.categoria)?.nome}</td>
                      <td className="p-2 text-xs text-destructive">{[...(l.duplicata ? ['Possível duplicata (IN 334/2026, art. 8º, V/VI)'] : []), ...l.erros].join('; ')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setPasso(2)}>Voltar</Button>
            <Button className="flex-1" size="lg" disabled={validas.length === 0} onClick={() => void salvarTudo()}>Salvar {validas.length} despesas</Button>
          </div>
        </div>
      )}
    </>
  )
}

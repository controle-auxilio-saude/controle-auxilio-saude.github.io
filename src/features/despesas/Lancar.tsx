import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Cabecalho, Campo, CampoMoeda } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIAS, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { competenciaDe, hojeISO, nomeCompetencia } from '@/domain/datas'
import { formatarBRL } from '@/domain/dinheiro'
import { novaDespesa } from '@/domain/fabrica'
import type { Despesa } from '@/domain/tipos'
import { anexarArquivo, resolverBeneficiario, salvar } from '@/data/repositorio'
import type { ValorBeneficiario } from '@/domain/parentesco'
import { BotoesBeneficiario } from './SeletorBeneficiario'
import { usuarioDoBanco } from '@/data/db'
import { FormDespesa } from './FormDespesa'
import { escolherPessoa, usePessoas } from '@/data/pessoa'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { FAMILIA } from '@/domain/titulares'
import { ICONES, CORES } from './IconeCategoria'

/**
 * Lançamento rápido em até 3 toques: valor → categoria (grade de ícones) → data (padrão hoje).
 * "Mais detalhes" abre o formulário completo.
 */
export function Lancar() {
  const [params] = useSearchParams()
  const comp = params.get('comp')
  const navegar = useNavigate()
  const dataPadrao = comp && comp !== competenciaDe(hojeISO()) ? `${comp}-01` : hojeISO()
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1)
  const [valor, setValor] = useState<number | null>(null)
  const [categoria, setCategoria] = useState<CategoriaId | null>(null)
  const [data, setData] = useState(dataPadrao)
  const [beneficiario, setBeneficiario] = useState<ValorBeneficiario>('titular')
  const [detalhes, setDetalhes] = useState<Despesa | null>(null)
  const p = usePessoas()
  // para quem é o lançamento (D-035): o titular escolhido nas telas, ou o principal se a escolha for a Família
  const [paraQuem, setParaQuem] = useState<string | null>(null)
  const titularId = paraQuem ?? p.titularParaLancar

  const montar = async () =>
    novaDespesa({
      user_id: usuarioDoBanco(),
      valor_pago: valor ?? 0,
      categoria: categoria ?? 'consultas',
      subcategoria: categoria ? (subcategoriasDa(categoria)[0]?.id ?? null) : null,
      data_despesa: data,
      competencia: comp ?? competenciaDe(data),
      beneficiario_id: await resolverBeneficiario(beneficiario),
      titular_id: titularId,
    })

  async function gravar(d: Despesa, arquivos: File[] = []) {
    try {
      await salvar('despesas', d)
    } catch {
      toast.error('Não foi possível salvar a despesa neste aparelho. Tente de novo.')
      return
    }
    for (const f of arquivos) {
      try {
        await anexarArquivo(d.id, f, f.name)
      } catch {
        toast.error(`A despesa foi salva, mas o anexo "${f.name}" não. Abra a despesa e anexe de novo.`)
      }
    }
    toast.success(`Despesa de ${formatarBRL(d.valor_pago)} lançada em ${nomeCompetencia(d.competencia)}${p.varios ? ` para ${p.nomePorId(d.titular_id)}` : ''}.`)
    // a tela do mês precisa mostrar a pessoa do lançamento
    if (p.varios && p.sel !== FAMILIA && p.sel !== d.titular_id && d.titular_id) escolherPessoa(d.titular_id)
    navegar(`/mes/${d.competencia}`)
  }

  // padrão de "voltar": no passo 1 volta para a tela anterior; nos demais, para o passo anterior
  const voltar = () => {
    if (detalhes) return setDetalhes(null)
    if (etapa > 1) return setEtapa((etapa - 1) as 1 | 2)
    if (window.history.length > 1) navegar(-1)
    else navegar('/')
  }
  const erroData = !data ? 'Informe a data da despesa.' : null
  const nomeCategoria = categoria ? CATEGORIAS.find((c) => c.id === categoria)?.nome : null

  if (detalhes) {
    return (
      <>
        <Cabecalho titulo="Nova despesa" subtitulo="Preencha o que tiver. O checklist mostra os documentos exigidos." aoVoltar={voltar} rotuloVoltar="Voltar ao passo 3" />
        <FormDespesa inicial={detalhes} salva={false} aoSalvar={gravar} />
      </>
    )
  }

  return (
    <>
      <Cabecalho titulo="Lançar despesa" subtitulo={`Passo ${etapa} de 3${comp ? ` · ${nomeCompetencia(comp)}` : ''}`} aoVoltar={voltar} rotuloVoltar={etapa === 1 ? 'Voltar' : `Voltar ao passo ${etapa - 1}`} />
      <div className="grid gap-4">
        {p.varios && (
          <div className="grid gap-1.5">
            <span className="text-sm font-medium" id="lancar-para">Lançar para</span>
            <SeletorPessoa comFamilia={false} rotulo="Lançar para" valor={titularId} aoMudar={setParaQuem} />
          </div>
        )}
        {/* resumo do que já foi escolhido (passos 2 e 3) */}
        {etapa > 1 && valor != null && (
          <p className="flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-base lg:gap-3 lg:px-4 lg:py-3 lg:text-xl" aria-live="polite">
            {etapa === 3 && categoria ? (
              <>
                <span className="grid size-8 place-items-center rounded-full text-white lg:size-10" style={{ background: CORES[categoria] }} aria-hidden>{(() => { const I = ICONES[categoria]; return <I className="size-4 lg:size-5" /> })()}</span>
                <span><strong>{formatarBRL(valor)}</strong> em <strong>{nomeCategoria}</strong></span>
              </>
            ) : (
              <span>Valor: <strong>{formatarBRL(valor)}</strong></span>
            )}
          </p>
        )}

        {etapa === 1 && (
          <form onSubmit={(e) => { e.preventDefault(); if (valor) setEtapa(2) }} className="grid max-w-2xl gap-4">
            <Campo rotulo="Quanto você pagou?">{(id) => <CampoMoeda id={id} valor={valor} aoMudar={setValor} autoFocus className="[&_input]:h-16 [&_input]:text-3xl [&_input]:font-semibold" />}</Campo>
            <Button type="submit" size="lg" disabled={!valor}>Continuar</Button>
          </form>
        )}

        {etapa === 2 && (
          <div className="grid gap-3">
            <p className="text-lg font-semibold lg:text-2xl">Qual a categoria?</p>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5 lg:gap-4">
              {CATEGORIAS.map((c) => {
                const I = ICONES[c.id]
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-label={c.nome}
                      onClick={() => { setCategoria(c.id); setEtapa(3) }}
                      className="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-card p-2 text-center text-sm leading-tight font-semibold ring-1 ring-foreground/10 transition hover:ring-primary active:scale-95 sm:min-h-36 sm:text-base lg:min-h-48 lg:gap-4 lg:rounded-3xl lg:p-4 lg:text-xl"
                    >
                      <span className="grid size-14 place-items-center rounded-full text-white sm:size-16 lg:size-24" style={{ background: CORES[c.id] }} aria-hidden><I className="size-7 sm:size-8 lg:size-12" /></span>
                      {/* permite quebrar a linha depois da barra (ex.: "saúde/odontológico") */}
                      <span className="max-w-full">{c.nome.replace('/', '/\u200b')}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button variant="outline" size="lg" className="min-h-14 w-full justify-self-center border-2 border-primary/50 bg-primary/15 text-lg font-bold hover:bg-primary/25 dark:border-primary/50 dark:bg-primary/15 dark:hover:bg-primary/25 sm:w-96 lg:min-h-16 lg:text-xl" onClick={voltar}><ChevronLeft className="size-6" aria-hidden /> Voltar</Button>
          </div>
        )}

        {etapa === 3 && (
          <form noValidate onSubmit={async (e) => { e.preventDefault(); if (erroData) return; await gravar(await montar()) }} className="grid max-w-2xl gap-4">
            <Campo rotulo="Data da despesa" ajuda="Padrão: hoje." erro={erroData}>{(id) => <Input id={id} type="date" aria-invalid={Boolean(erroData)} value={data} onChange={(e) => setData(e.target.value)} required />}</Campo>
            <div className="grid gap-1.5">
              <span className="text-sm font-medium" id="de-quem">De quem é?</span>
              <BotoesBeneficiario valor={beneficiario} aoMudar={setBeneficiario} />
            </div>
            <Button type="submit" size="lg" disabled={Boolean(erroData)}>Salvar {formatarBRL(valor)}</Button>
            <Button type="button" variant="outline" disabled={Boolean(erroData)} onClick={async () => setDetalhes(await montar())}>Mais detalhes (prestador, documentos, anexos)</Button>
            <Button type="button" variant="outline" size="lg" className="min-h-14 w-full justify-self-center border-2 border-primary/50 bg-primary/15 text-lg font-bold hover:bg-primary/25 dark:border-primary/50 dark:bg-primary/15 dark:hover:bg-primary/25 sm:w-96 lg:min-h-16 lg:text-xl" onClick={voltar}><ChevronLeft className="size-6" aria-hidden /> Voltar</Button>
          </form>
        )}
      </div>
    </>
  )
}

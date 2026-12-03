import { BookOpen, Search, Sparkles } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Aviso, Cabecalho, Carregando } from '@/components/comum'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useChaveIa } from '@/data/chaveIa'
import { useConfig } from '@/data/repositorio'
import { AVISOS_TEMA, avisosDaPergunta, NAO_CONSTA, PERGUNTAS_RAPIDAS } from '@/knowledge/avisos'
import { responder, type Resposta } from '@/knowledge/busca'
import { obterIndice } from '@/knowledge/carregar'
import { fonte } from '@/knowledge/fontes'

function realcar(texto: string, termos: string[]) {
  if (!termos.length) return texto
  const re = new RegExp(`(${termos.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '')).join('|')})`, 'gi')
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
  // realça pela forma sem acento, preservando o texto original
  const semAcento = norm(texto)
  const partes: Array<{ t: string; m: boolean }> = []
  let ultimo = 0
  for (const m of semAcento.matchAll(re)) {
    const i = m.index ?? 0
    partes.push({ t: texto.slice(ultimo, i), m: false }, { t: texto.slice(i, i + m[0].length), m: true })
    ultimo = i + m[0].length
  }
  partes.push({ t: texto.slice(ultimo), m: false })
  return partes.map((p, i) => (p.m ? <mark key={i} className="rounded bg-amber-200/70 px-0.5 dark:bg-amber-500/30">{p.t}</mark> : p.t))
}

export default function Duvidas() {
  const config = useConfig()
  const [pergunta, setPergunta] = useState('')
  const [resposta, setResposta] = useState<(Resposta & { pergunta: string; avisos: typeof AVISOS_TEMA }) | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [ia, setIa] = useState<{ texto?: string; erro?: string; carregando?: boolean } | null>(null)
  const chaveIa = useChaveIa()
  const iaAtiva = Boolean(config?.preferencias?.iaAtiva && chaveIa)

  useEffect(() => {
    void obterIndice()
  }, [])

  async function buscar(texto: string, consulta?: string, tema?: string) {
    if (!texto.trim()) return
    setCarregando(true)
    setIa(null)
    const { indice } = await obterIndice()
    const r = responder(indice, consulta ?? texto, 6, !consulta)
    const avisos = tema ? AVISOS_TEMA.filter((a) => a.id === tema) : avisosDaPergunta(texto)
    setResposta({ ...r, pergunta: texto, avisos })
    setCarregando(false)
  }

  async function perguntarIa() {
    if (!resposta || !chaveIa) return
    setIa({ carregando: true })
    const { perguntarIA, mensagemErroIA } = await import('@/knowledge/ia')
    try {
      setIa({ texto: await perguntarIA(chaveIa, resposta.pergunta, resposta.resultados, config?.preferencias?.modeloIa || undefined) })
    } catch (e) {
      setIa({ erro: mensagemErroIA(e) })
    }
  }

  return (
    <>
      <Cabecalho titulo="Tira-dúvidas" subtitulo="Busca nas normas e documentos carregados em docs/fontes. Sempre com a fonte." />
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void buscar(pergunta) }} className="mb-3 flex gap-2">
        <Input value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Ex.: óculos de sol é reembolsável?" aria-label="Sua pergunta" enterKeyHint="search" />
        <Button type="submit" size="icon" aria-label="Buscar"><Search /></Button>
      </form>
      <ul className="mb-4 flex flex-wrap gap-2" aria-label="Perguntas rápidas">
        {PERGUNTAS_RAPIDAS.map((p) => (
          <li key={p.rotulo}>
            <Button variant="outline" className="h-auto min-h-11 rounded-full whitespace-normal" onClick={() => { setPergunta(p.rotulo); void buscar(p.rotulo, p.consulta, p.tema) }}>
              {p.rotulo}
            </Button>
          </li>
        ))}
      </ul>

      {carregando && <Carregando linhas={2} />}

      {resposta && !carregando && (
        <section aria-live="polite" className="grid gap-3">
          {resposta.avisos.map((a) => (
            <Aviso key={a.id} nivel="aviso" titulo={a.titulo} fonte={a.fontes}>{a.texto}</Aviso>
          ))}
          {!resposta.consta && <Aviso nivel="info" titulo="Não consta">{NAO_CONSTA}</Aviso>}

          {iaAtiva && resposta.resultados.length > 0 && (
            <div className="rounded-xl border border-primary/30 p-3">
              {!ia && <Button variant="outline" onClick={() => void perguntarIa()}><Sparkles aria-hidden /> Resumir com IA (só a pergunta e os trechos são enviados)</Button>}
              {ia?.carregando && <p className="text-sm text-muted-foreground">Consultando a IA…</p>}
              {ia?.erro && <p role="alert" className="text-sm text-destructive">{ia.erro}</p>}
              {ia?.texto && (
                <div>
                  <p className="mb-1 flex items-center gap-1 text-xs font-medium text-primary"><Sparkles className="size-3" aria-hidden /> Resposta da IA, baseada só nos trechos abaixo. Confira as fontes.</p>
                  <p className="whitespace-pre-line text-sm">{ia.texto}</p>
                </div>
              )}
            </div>
          )}

          <h2 className="text-sm font-medium text-muted-foreground">{resposta.consta ? 'Trechos encontrados' : 'Trechos relacionados (não respondem diretamente)'}</h2>
          <ol className="grid gap-3">
            {resposta.resultados.map((r, i) => {
              const f = fonte(r.doc)
              return (
                <li key={r.id} className="rounded-xl bg-card p-4 ring-1 ring-foreground/5">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant={f.peso === 1 ? 'default' : f.peso === 4 ? 'outline' : 'secondary'}>{i + 1}. {f.curto}</Badge>
                    <span className="text-sm font-medium">{r.secao}</span>
                  </div>
                  <p className="line-clamp-[12] whitespace-pre-line text-sm leading-relaxed">{realcar(r.texto, resposta.termos)}</p>
                  {f.ressalva && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">{f.ressalva}</p>}
                  <Link to={`/duvidas/doc/${r.doc}?trecho=${encodeURIComponent(r.id)}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
                    <BookOpen className="size-4" aria-hidden /> Ver no documento
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {!resposta && !carregando && (
        <Aviso>As respostas mostram trechos das normas públicas, com a fonte. O app não fala em nome de nenhum órgão. Em caso de dúvida, consulte a DGP/PF ou a Central de Atendimento (0800 997 6800).</Aviso>
      )}
    </>
  )
}

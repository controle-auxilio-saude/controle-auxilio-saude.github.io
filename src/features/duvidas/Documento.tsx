import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { Aviso, Cabecalho, Carregando } from '@/components/comum'
import { Switch } from '@/components/ui/switch'
import type { Trecho } from '@/knowledge/chunker'
import { obterIndice } from '@/knowledge/carregar'
import { fonte } from '@/knowledge/fontes'
import { cn } from '@/lib/utils'

const textos = import.meta.glob('/docs/fontes/*.md', { query: '?raw', import: 'default' })

/** "Ver no documento": o documento inteiro, dividido nos mesmos trechos da busca, com o trecho citado em destaque. */
export default function Documento() {
  const { doc = '' } = useParams()
  const [p] = useSearchParams()
  const alvo = p.get('trecho')
  const [trechos, setTrechos] = useState<Trecho[] | null>(null)
  const [integral, setIntegral] = useState<string | null>(null)
  const [verIntegral, setVerIntegral] = useState(false)
  const f = fonte(doc)

  useEffect(() => {
    void obterIndice().then(({ trechos: t }) => setTrechos(t.filter((x) => x.doc === doc)))
  }, [doc])
  useEffect(() => {
    if (!alvo || !trechos) return
    document.getElementById(alvo)?.scrollIntoView({ block: 'center' })
  }, [alvo, trechos])
  useEffect(() => {
    if (verIntegral && integral == null) void textos[`/docs/fontes/${doc}.md`]?.().then((t) => setIntegral(String(t)))
  }, [verIntegral, integral, doc])

  return (
    <>
      <Cabecalho titulo={f.curto} subtitulo={f.titulo} voltar="/duvidas" />
      {f.ressalva && <div className="mb-3"><Aviso nivel="aviso">{f.ressalva}</Aviso></div>}
      <label className="mb-3 flex min-h-11 items-center gap-3 text-sm"><Switch checked={verIntegral} onCheckedChange={(v) => setVerIntegral(Boolean(v))} /> Ver o texto integral do arquivo</label>
      {verIntegral ? (
        integral == null ? <Carregando /> : <pre className="overflow-x-auto rounded-xl bg-card p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap ring-1 ring-foreground/5">{integral}</pre>
      ) : !trechos ? (
        <Carregando />
      ) : (
        <ol className="grid gap-2">
          {trechos.map((t) => (
            <li key={t.id} id={t.id} className={cn('scroll-mt-20 rounded-xl bg-card p-4 ring-1 ring-foreground/5', t.id === alvo && 'ring-2 ring-primary')}>
              <p className="mb-1 text-sm font-semibold">{t.secao}</p>
              <p className="whitespace-pre-line text-sm leading-relaxed">{t.texto}</p>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

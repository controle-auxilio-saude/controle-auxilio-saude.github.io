import { useState } from 'react'
import { toast } from 'sonner'
import { Aviso, Campo, CampoMoeda, Folha } from '@/components/comum'
import { SeletorPessoa } from '@/components/SeletorPessoa'
import { Button } from '@/components/ui/button'
import { usuarioDoBanco } from '@/data/db'
import { usePessoas } from '@/data/pessoa'
import { excluir, salvar, useLimites } from '@/data/repositorio'
import { anoDe, mesDe, nomeCompetencia } from '@/domain/datas'
import { limiteDoTitular } from '@/domain/titulares'
import type { Limite } from '@/domain/tipos'
import { cn } from '@/lib/utils'

/** Altera o limite mensal de um titular: só no mês aberto ou dele em diante (D-037). */
export function FolhaLimiteMes({ comp, aoFechar }: { comp: string; aoFechar: () => void }) {
  const p = usePessoas()
  const limites = useLimites()
  const [quem, setQuem] = useState<string | null>(null)
  const titularId = quem ?? p.titularParaLancar
  const atual = limiteDoTitular(limites, anoDe(comp), mesDe(comp), titularId, p.titulares)
  const [digitado, setDigitado] = useState<{ valor: number | null } | null>(null)
  const valor = digitado ? digitado.valor : atual || null
  const [soMes, setSoMes] = useState(true)
  const minhas = limites.filter((l) => l.titular_id === titularId && l.inicio_vigencia.startsWith(comp))
  const nome = p.varios ? ` de ${p.nomePorId(titularId)}` : ''

  async function gravar() {
    if (!valor || !titularId) return toast.error('Informe o valor do limite.')
    const existente = minhas.find((l) => Boolean(l.so_mes) === soMes)
    // "deste mês em diante" substitui também o valor que valia só neste mês
    if (!soMes) for (const l of minhas.filter((x) => x.so_mes)) await excluir('limites', l.id)
    await salvar('limites', { id: existente?.id ?? crypto.randomUUID(), user_id: usuarioDoBanco(), titular_id: titularId, so_mes: soMes, valor, inicio_vigencia: `${comp}-01`, fonte: 'Alterado por você' } satisfies Limite)
    toast.success(`Limite${nome} alterado ${soMes ? `só em ${nomeCompetencia(comp)}` : `de ${nomeCompetencia(comp)} em diante`}.`)
    aoFechar()
  }
  async function voltar() {
    for (const l of minhas) await excluir('limites', l.id)
    toast.success(`Limite${nome} de ${nomeCompetencia(comp)} voltou ao valor anterior.`)
    aoFechar()
  }

  return (
    <Folha aberta aoFechar={aoFechar} titulo={`Limite de ${nomeCompetencia(comp)}`} descricao="Escolha o valor mensal usado para calcular o reembolsável.">
      <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void gravar() }}>
        {p.varios && (
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">De quem é o limite?</span>
            <SeletorPessoa comFamilia={false} rotulo="De quem é o limite?" valor={titularId} aoMudar={(v) => { setQuem(v); setDigitado(null) }} />
          </div>
        )}
        <Campo rotulo="Limite mensal">{(id) => <CampoMoeda key={`${titularId}-${atual}`} id={id} valor={valor} aoMudar={(v) => setDigitado({ valor: v })} />}</Campo>
        <div role="radiogroup" aria-label="Quando vale" className="grid gap-2 sm:grid-cols-2">
          {([[true, 'Só neste mês'], [false, 'Deste mês em diante']] as const).map(([v, rotulo]) => (
            <button key={rotulo} type="button" role="radio" aria-checked={soMes === v} onClick={() => setSoMes(v)} className={cn('min-h-12 rounded-xl px-3 text-sm font-medium ring-1 transition', soMes === v ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-foreground/15 hover:ring-primary/60')}>{rotulo}</button>
          ))}
        </div>
        {!soMes && <p className="text-xs text-muted-foreground">Vale até o próximo valor cadastrado, se houver um em mês posterior.</p>}
        <Aviso>Isto muda só as contas do app. O limite oficial é o fixado pela PF.</Aviso>
        <Button type="submit" size="lg" disabled={!valor}>Salvar limite</Button>
        {minhas.length > 0 && <Button type="button" variant="outline" onClick={() => void voltar()}>Voltar ao valor anterior</Button>}
      </form>
    </Folha>
  )
}

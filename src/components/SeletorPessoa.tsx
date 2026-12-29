import { User, Users } from 'lucide-react'
import { usePessoas } from '@/data/pessoa'
import { FAMILIA, type Selecao } from '@/domain/titulares'
import { cn } from '@/lib/utils'

/**
 * Botões "Diogo | Gleice | Família". Só aparece quando a conta tem mais de um titular (D-035).
 * Sem `valor`, usa e muda a pessoa escolhida para todas as telas; com `valor`, é controlado
 * (ex.: "Lançar para" no lançamento, que não aceita a Família).
 */
export function SeletorPessoa({ valor, aoMudar, comFamilia = true, rotulo = 'Mostrar', className }: { valor?: Selecao | null; aoMudar?: (v: Selecao) => void; comFamilia?: boolean; rotulo?: string; className?: string }) {
  const p = usePessoas()
  if (!p.varios) return null
  const atual = valor ?? p.sel
  const mudar = aoMudar ?? p.escolher
  const opcoes = [...p.titulares.map((t) => ({ id: t.id, nome: p.nome(t), familia: false })), ...(comFamilia ? [{ id: FAMILIA, nome: p.nomeFamilia, familia: true }] : [])]
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn('flex flex-wrap gap-2', className)}>
      {opcoes.map((o) => {
        const ativo = atual === o.id
        const Icone = o.familia ? Users : User
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => mudar(o.id)}
            className={cn(
              'inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 text-base font-semibold ring-1 transition',
              ativo ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-foreground/15 hover:ring-primary/60',
            )}
          >
            <Icone className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{o.nome}</span>
          </button>
        )
      })}
    </div>
  )
}

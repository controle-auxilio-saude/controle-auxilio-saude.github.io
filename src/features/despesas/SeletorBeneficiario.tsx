import { opcoesBeneficiario, type ValorBeneficiario } from '@/domain/parentesco'
import { useDependentes } from '@/data/repositorio'
import { cn } from '@/lib/utils'

/** "De quem é?" em botões grandes (lançamento rápido). */
export function BotoesBeneficiario({ valor, aoMudar }: { valor: ValorBeneficiario; aoMudar: (v: ValorBeneficiario) => void }) {
  const opcoes = opcoesBeneficiario(useDependentes())
  return (
    <div role="radiogroup" aria-label="De quem é?" className="grid grid-cols-3 gap-2">
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => aoMudar(o.valor)}
          className={cn('min-h-12 rounded-xl px-2 text-sm font-medium ring-1 ring-foreground/10 transition', valor === o.valor ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card hover:ring-primary/50')}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

/** "De quem é?" em lista (formulário completo e lote). */
export function SelectBeneficiario({ id, valor, aoMudar }: { id?: string; valor: ValorBeneficiario; aoMudar: (v: ValorBeneficiario) => void }) {
  const opcoes = opcoesBeneficiario(useDependentes())
  return (
    <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value as ValorBeneficiario)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base">
      {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
    </select>
  )
}

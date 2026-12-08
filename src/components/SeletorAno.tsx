import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Seletor de ano compacto: ‹ 2026 ›. Usado ao lado do título. */
export function SeletorAno({ ano, anos, aoMudar }: { ano: number; anos: number[]; aoMudar: (a: number) => void }) {
  return (
    <div className="flex shrink-0 items-center" role="group" aria-label="Ano">
      <Button variant="ghost" size="icon" onClick={() => aoMudar(ano - 1)} aria-label="Ano anterior"><ChevronLeft className="size-5" /></Button>
      <select value={ano} onChange={(e) => aoMudar(Number(e.target.value))} aria-label="Ano" className="h-11 appearance-none rounded-lg border bg-background px-2 text-center text-lg font-bold tabular-nums">
        {[...new Set([...anos, ano])].sort().map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <Button variant="ghost" size="icon" onClick={() => aoMudar(ano + 1)} aria-label="Próximo ano"><ChevronRight className="size-5" /></Button>
    </div>
  )
}

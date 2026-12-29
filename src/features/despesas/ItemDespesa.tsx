import { Paperclip, Pencil, Trash2 } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Valor } from '@/components/comum'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { getCategoria } from '@/domain/categorias'
import { formatarData } from '@/domain/datas'
import { rotuloStatus } from '@/domain/status'
import type { Dependente, Despesa } from '@/domain/tipos'
import { excluir, restaurar, useAnexos } from '@/data/repositorio'
import { cn } from '@/lib/utils'
import { IconeCategoria } from './IconeCategoria'

const LARGURA_ACOES = 144

/** Despesa em cartão. Deslizar para a esquerda mostra Editar e Excluir (com "desfazer"). */
export function ItemDespesa({ d, dependentes, selecionavel, selecionado, aoSelecionar, nomeTitular }: { d: Despesa; dependentes: Dependente[]; selecionavel?: boolean; selecionado?: boolean; aoSelecionar?: (v: boolean) => void; /** De quem é o auxílio (mostrado na visão Família). */ nomeTitular?: string }) {
  const navegar = useNavigate()
  const [dx, setDx] = useState(0)
  const inicio = useRef<{ x: number; y: number; dx: number } | null>(null)
  const arrastou = useRef(false)
  const anexos = useAnexos(d.id)
  const benef = d.beneficiario_id ? dependentes.find((x) => x.id === d.beneficiario_id)?.nome : 'Titular'

  const down = (e: PointerEvent) => {
    inicio.current = { x: e.clientX, y: e.clientY, dx }
    arrastou.current = false
  }
  const move = (e: PointerEvent) => {
    if (!inicio.current) return
    const mx = e.clientX - inicio.current.x
    if (Math.abs(mx) < 8 || Math.abs(e.clientY - inicio.current.y) > Math.abs(mx)) return
    arrastou.current = true
    setDx(Math.max(-LARGURA_ACOES, Math.min(0, inicio.current.dx + mx)))
  }
  const up = () => {
    if (!inicio.current) return
    setDx(dx < -LARGURA_ACOES / 2 ? -LARGURA_ACOES : 0)
    inicio.current = null
  }

  async function apagar() {
    setDx(0)
    await excluir('despesas', d.id)
    toast('Despesa excluída', { action: { label: 'Desfazer', onClick: () => void restaurar('despesas', d.id) } })
  }

  return (
    <li className="relative overflow-hidden rounded-xl">
      <div className="absolute inset-y-0 right-0 flex" style={{ width: LARGURA_ACOES }} aria-hidden={dx === 0}>
        <button type="button" tabIndex={dx === 0 ? -1 : 0} onClick={() => navegar(`/despesa/${d.id}`)} className="flex flex-1 flex-col items-center justify-center gap-1 bg-secondary text-xs font-medium">
          <Pencil className="size-5" aria-hidden /> Editar
        </button>
        <button type="button" tabIndex={dx === 0 ? -1 : 0} onClick={apagar} className="flex flex-1 flex-col items-center justify-center gap-1 bg-destructive text-xs font-medium text-white">
          <Trash2 className="size-5" aria-hidden /> Excluir
        </button>
      </div>
      <div
        className={cn('relative flex touch-pan-y items-center gap-3 bg-card p-3 ring-1 ring-foreground/5 transition-transform', inicio.current && 'transition-none')}
        style={{ transform: `translateX(${dx}px)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {selecionavel && <Checkbox checked={selecionado} onCheckedChange={(v) => aoSelecionar?.(Boolean(v))} className="size-5" aria-label="Selecionar despesa" />}
        <IconeCategoria categoria={d.categoria} />
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => {
            if (arrastou.current) return
            if (dx !== 0) return setDx(0)
            navegar(`/despesa/${d.id}`)
          }}
        >
          <p className="truncate font-medium">{d.prestador_nome || d.observacoes?.split(' — ')[0] || getCategoria(d.categoria).nome}</p>
          <p className="truncate text-xs text-muted-foreground">
            {formatarData(d.data_despesa)} · {benef ?? 'Dependente'} · {getCategoria(d.categoria).nome}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {nomeTitular && <Badge variant="outline" className="border-primary/50 text-[11px] text-primary">{nomeTitular}</Badge>}
            <Badge variant={d.glosa ? 'destructive' : d.status === 'liberado' ? 'default' : 'secondary'} className="text-[11px]">{rotuloStatus(d.status, d.glosa)}</Badge>
            {d.exterior && <Badge variant="outline" className="text-[11px]">Exterior</Badge>}
            {anexos.length > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-muted-foreground"><Paperclip className="size-3" aria-hidden />{anexos.length}<span className="sr-only"> anexos</span></span>
            )}
          </div>
        </button>
        <Valor v={d.valor_pago} className="shrink-0 font-semibold" />
      </div>
    </li>
  )
}

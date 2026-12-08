import { AlertTriangle, ChevronLeft, Info, OctagonAlert } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AVISO_INDEPENDENTE } from '@/domain/avisos'
import { formatarBRL, lerValor } from '@/domain/dinheiro'
import { cn } from '@/lib/utils'

/** Bottom sheet no celular e janela central no computador. */
export function Folha({ aberta, aoFechar, titulo, descricao, children, larga }: { aberta: boolean; aoFechar: () => void; titulo: string; descricao?: string; children: ReactNode; larga?: boolean }) {
  return (
    <Dialog open={aberta} onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent
        className={cn(
          'top-auto bottom-0 left-0 max-h-[92dvh] max-w-full translate-x-0 translate-y-0 overflow-y-auto rounded-t-2xl rounded-b-none p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-base data-open:slide-in-from-bottom-10',
          'sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl',
          larga ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="mx-auto -mt-2 mb-1 h-1.5 w-12 rounded-full bg-muted sm:hidden" aria-hidden />
        <DialogHeader>
          <DialogTitle className="text-lg">{titulo}</DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** Botão "voltar" padrão do app: seta à esquerda, área de toque de 44 px. */
export function BotaoVoltarIcone({ para, aoClicar, rotulo = 'Voltar' }: { para?: string; aoClicar?: () => void; rotulo?: string }) {
  const classe = '-ml-2 grid size-11 shrink-0 place-items-center rounded-lg text-foreground hover:bg-muted'
  if (para) {
    return (
      <Link to={para} className={classe} aria-label={rotulo}>
        <ChevronLeft className="size-6" aria-hidden />
      </Link>
    )
  }
  return (
    <button type="button" onClick={aoClicar} className={classe} aria-label={rotulo}>
      <ChevronLeft className="size-6" aria-hidden />
    </button>
  )
}

/**
 * Cabeçalho padrão das telas: seta de voltar (opcional) ao lado do título, título em maiúsculas
 * (só visual, via CSS: o leitor de tela lê normalmente) e um espaço ao lado do título (ex.: ano).
 */
export function Cabecalho({ titulo, subtitulo, voltar, aoVoltar, rotuloVoltar, aoLado, acoes }: { titulo: string; subtitulo?: ReactNode; voltar?: string; aoVoltar?: () => void; rotuloVoltar?: string; aoLado?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mb-4 flex items-start gap-2">
      {(voltar || aoVoltar) && <BotaoVoltarIcone para={voltar} aoClicar={aoVoltar} rotulo={rotuloVoltar} />}
      <div className="min-w-0 flex-1">
        <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="text-base font-bold tracking-wide uppercase min-[380px]:text-lg min-[400px]:text-xl sm:text-2xl">{titulo}</h1>
          {aoLado}
        </div>
        {subtitulo && <p className="text-sm text-muted-foreground">{subtitulo}</p>}
      </div>
      {acoes && <div className="flex shrink-0 gap-2">{acoes}</div>}
    </header>
  )
}

export function Campo({ rotulo, ajuda, erro, children, id }: { rotulo: string; ajuda?: ReactNode; erro?: string | null; children: (id: string) => ReactNode; id?: string }) {
  const gerado = useId()
  const cid = id ?? gerado
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={cid} className="text-sm font-medium">{rotulo}</Label>
      {children(cid)}
      {ajuda && !erro && <p className="text-xs text-muted-foreground">{ajuda}</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  )
}

/** Campo de valor em reais: teclado decimal e máscara R$. */
export function CampoMoeda({ valor, aoMudar, id, autoFocus, rotuloAria, className }: { valor: number | null; aoMudar: (v: number | null) => void; id?: string; autoFocus?: boolean; rotuloAria?: string; className?: string }) {
  const [texto, setTexto] = useState(valor != null ? formatarBRL(valor).replace('R$ ', '') : '')
  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">R$</span>
      <Input
        id={id}
        aria-label={rotuloAria}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        className="pl-10 tabular-nums"
        placeholder="0,00"
        value={texto}
        onChange={(e) => {
          // máscara: só dígitos, vírgula como separador decimal
          const digitos = e.target.value.replace(/\D/g, '').slice(0, 11)
          if (!digitos) {
            setTexto('')
            aoMudar(null)
            return
          }
          const n = Number(digitos) / 100
          setTexto(formatarBRL(n).replace('R$ ', ''))
          aoMudar(lerValor(n))
        }}
      />
    </div>
  )
}

export type NivelAviso = 'erro' | 'aviso' | 'info'
export function Aviso({ nivel = 'info', titulo, children, fonte }: { nivel?: NivelAviso; titulo?: string; children: ReactNode; fonte?: string }) {
  const Icone = nivel === 'erro' ? OctagonAlert : nivel === 'aviso' ? AlertTriangle : Info
  return (
    <div
      role={nivel === 'erro' ? 'alert' : 'note'}
      className={cn(
        'flex gap-3 rounded-xl border p-3 text-sm',
        nivel === 'erro' && 'border-destructive/40 bg-destructive/5',
        nivel === 'aviso' && 'border-amber-500/40 bg-amber-50 dark:bg-amber-950/30',
        nivel === 'info' && 'border-primary/30 bg-primary/5',
      )}
    >
      <Icone className={cn('mt-0.5 size-5 shrink-0', nivel === 'erro' ? 'text-destructive' : nivel === 'aviso' ? 'text-amber-700 dark:text-amber-400' : 'text-primary')} aria-hidden />
      <div className="min-w-0 space-y-1">
        {titulo && <p className="font-medium">{titulo}</p>}
        <div>{children}</div>
        {fonte && <p className="text-xs text-muted-foreground">Fonte: {fonte}</p>}
      </div>
    </div>
  )
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed p-8 text-center">
      <p className="font-medium">{titulo}</p>
      {children && <div className="mt-2 text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

export { Carregando } from './Carregando'

export function Rodape({ className }: { className?: string }) {
  return (
    <footer className={cn('px-4 py-4 text-center text-xs leading-relaxed text-muted-foreground', className)}>
      {AVISO_INDEPENDENTE}{' '}
      <a href="#/privacidade" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 sm:min-h-0">Política de Privacidade</a>
    </footer>
  )
}

export function Logo({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={40} height={40} className={cn('size-10', className)} />
}

export function Valor({ v, className }: { v: number | null | undefined; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatarBRL(v)}</span>
}

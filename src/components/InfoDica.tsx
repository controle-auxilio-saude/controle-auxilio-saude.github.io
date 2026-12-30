import { Popover } from '@base-ui/react/popover'
import { Info } from 'lucide-react'

/** Botão "i": explica um número ao passar o mouse, ao tocar (celular) ou pelo teclado. */
export function InfoDica({ sobre, texto }: { sobre: string; texto: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={100}
        aria-label={`O que é ${sobre}?`}
        className="-my-2 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Info className="size-4" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={4} collisionPadding={12} className="z-50">
          <Popover.Popup className="max-w-72 rounded-xl border bg-popover p-3 text-sm text-popover-foreground shadow-lg outline-none">
            <Popover.Title className="mb-1 font-semibold">{sobre}</Popover.Title>
            <Popover.Description>{texto}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

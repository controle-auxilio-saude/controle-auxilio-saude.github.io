/** Indicador leve de carregamento (sem dependências), usado no pacote inicial. */
export function Carregando({ linhas = 3 }: { linhas?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="h-20 w-full animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  )
}

import { AVISO_INDEPENDENTE, NOME_APP } from '@/domain/avisos'
import { CATEGORIAS, SUBCATEGORIAS, subcategoriasDa } from '@/domain/categorias'

/** Tela provisória da Etapa 1: mostra a tabela de categorias para revisão. */
export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 p-4">
      <header className="flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-10" />
        <h1 className="text-xl font-semibold">{NOME_APP}</h1>
      </header>
      <main className="flex-1">
        <h2 className="mb-2 text-lg font-medium">Categorias e linhas da Matriz ({SUBCATEGORIAS.length})</h2>
        <ul className="space-y-4">
          {CATEGORIAS.map((c) => (
            <li key={c.id} className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
              <p className="font-medium text-marca-700 dark:text-marca-100">
                {c.nome} <span className="text-sm text-slate-500">— art. 7º, {c.inciso}</span>
              </p>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {subcategoriasDa(c.id).map((s) => (
                  <li key={s.id}>
                    {s.despesa} · {s.comprovantePagamento} · técnico: {s.documentoTecnico}
                    {s.condicoes && ` · ${s.condicoes}`}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800">{AVISO_INDEPENDENTE}</footer>
    </div>
  )
}

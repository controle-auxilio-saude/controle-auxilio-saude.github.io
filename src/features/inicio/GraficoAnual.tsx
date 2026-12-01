import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MESES_CURTOS } from '@/domain/datas'
import { formatarBRL } from '@/domain/dinheiro'
import type { ResumoAno } from '@/domain/limites'

/** Barras mês a mês (gasto e reembolsável), linha do limite e comparação com o ano anterior. */
export default function GraficoAnual({ atual, anterior }: { atual: ResumoAno; anterior: ResumoAno | null }) {
  const dados = atual.meses.map((m, i) => ({
    mes: MESES_CURTOS[i],
    Gasto: m.totalGasto,
    Reembolsável: m.reembolsavel,
    Limite: m.limite,
    ...(anterior ? { [`Gasto ${anterior.ano}`]: anterior.meses[i].totalGasto } : {}),
  }))
  return (
    <figure className="rounded-xl bg-card p-2 ring-1 ring-foreground/5" aria-label={`Gráfico de ${atual.ano}: gasto, reembolsável e limite por mês`}>
      <div className="h-72 w-full">
        <ResponsiveContainer>
          <ComposedChart data={dados} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR')} mil` : String(v))} />
            <Tooltip formatter={(v) => formatarBRL(Number(v))} />
            <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="Gasto" fill="#94a3b8" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Reembolsável" fill="#0f766e" radius={[4, 4, 0, 0]} />
            {anterior && <Line type="monotone" dataKey={`Gasto ${anterior.ano}`} stroke="#7c3aed" strokeDasharray="4 3" dot={false} />}
            <Line type="stepAfter" dataKey="Limite" stroke="#d97706" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

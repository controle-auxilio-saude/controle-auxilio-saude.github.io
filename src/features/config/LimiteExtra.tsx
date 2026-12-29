import { useState } from 'react'
import { toast } from 'sonner'
import { Campo, CampoMoeda, Folha, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { LimiteAdicional } from '@/domain/tipos'
import { usuarioDoBanco } from '@/data/db'
import { salvar, useAdicionais } from '@/data/repositorio'
import { usePessoas } from '@/data/pessoa'
import { verbaDoTitular } from '@/domain/titulares'

/** Explicação em linguagem simples do limite adicional (IN 334/2026, art. 10, §§ 4º a 7º; D-033). */
export const EXPLICACAO_LIMITE_EXTRA =
  'Quando sobra orçamento, a PF pode liberar no fim do ano uma verba extra por titular, que aumenta o quanto você recebe de volta. O app usa esse valor para cobrir o que passou do limite nos meses do mesmo ano. Só informe se saiu um ato oficial autorizando. Se não saiu, deixe em branco: o seu limite mensal continua o mesmo.'

export function FolhaLimiteExtra({ aberta, aoFechar, ano, atual, titularId = null, nomeTitular }: { aberta: boolean; aoFechar: () => void; ano: number; atual?: LimiteAdicional; titularId?: string | null; nomeTitular?: string }) {
  const [valor, setValor] = useState<number | null>(atual?.valor ?? null)
  const [ato, setAto] = useState(atual?.ato ?? '')
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={`Verba extra da PF — ${ano}${nomeTitular ? ` · ${nomeTitular}` : ''}`} descricao={`${EXPLICACAO_LIMITE_EXTRA} (IN 334/2026, art. 10, §§ 4º a 7º)`}>
      <div className="grid gap-4">
        <Campo rotulo="Valor extra liberado">{(id) => <CampoMoeda id={id} valor={valor} aoMudar={setValor} />}</Campo>
        <Campo rotulo="Ato que liberou (opcional)" ajuda="Ex.: número da portaria.">{(id) => <Input id={id} value={ato} onChange={(e) => setAto(e.target.value)} />}</Campo>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={async () => {
              await salvar('limites_adicionais', { id: atual?.id ?? crypto.randomUUID(), user_id: usuarioDoBanco(), titular_id: atual ? (atual.titular_id ?? null) : titularId, ano, valor: valor ?? 0, ato: ato || null, deleted: !valor })
              toast.success(valor ? 'Verba extra salva: o reembolsável do ano foi atualizado.' : 'Verba extra removida.')
              aoFechar()
            }}
          >
            Salvar
          </Button>
          <Button variant="outline" onClick={aoFechar}>Cancelar</Button>
        </div>
      </div>
    </Folha>
  )
}

/** Seção das Configurações: um item por ano (e por titular, quando há mais de um). */
export function SecaoLimiteExtra() {
  const adicionais = useAdicionais()
  const p = usePessoas()
  const anoAtual = new Date().getFullYear()
  const anos = [...new Set([anoAtual, ...adicionais.map((a) => a.ano)])].sort((a, b) => b - a)
  const alvos = p.varios ? p.titulares.map((t) => ({ id: t.id as string | null, nome: p.nome(t) })) : [{ id: p.titulares[0]?.id ?? null, nome: '' }]
  const [editando, setEditando] = useState<{ ano: number; titularId: string | null; nome: string } | null>(null)
  return (
    <>
      <p className="text-sm">{EXPLICACAO_LIMITE_EXTRA}</p>
      <ul className="grid gap-2">
        {anos.flatMap((ano) =>
          alvos.map((alvo) => {
            const a = verbaDoTitular(adicionais, ano, alvo.id, p.titulares)
            return (
              <li key={`${ano}-${alvo.id}`} className="flex items-center gap-2 rounded-lg bg-muted/40 p-2 text-sm">
                <span className="flex-1"><strong>{ano}{alvo.nome && ` · ${alvo.nome}`}:</strong> {a ? <><Valor v={a.valor} />{a.ato && ` (${a.ato})`}</> : 'não liberado'}</span>
                <Button variant="outline" onClick={() => setEditando({ ano, titularId: alvo.id, nome: alvo.nome })}>{a ? 'Alterar' : 'Informar'}</Button>
              </li>
            )
          }),
        )}
      </ul>
      {editando != null && (
        <FolhaLimiteExtra
          key={`${editando.ano}-${editando.titularId}`}
          aberta
          ano={editando.ano}
          titularId={editando.titularId}
          nomeTitular={editando.nome || undefined}
          atual={verbaDoTitular(adicionais, editando.ano, editando.titularId, p.titulares)}
          aoFechar={() => setEditando(null)}
        />
      )}
    </>
  )
}

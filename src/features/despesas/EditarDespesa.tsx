import { Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Cabecalho, Carregando, Vazio } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { nomeCompetencia } from '@/domain/datas'
import { anexarArquivo, excluir, restaurar, salvar, useDespesa } from '@/data/repositorio'
import { FormDespesa } from './FormDespesa'

export default function EditarDespesa() {
  const { id = '' } = useParams()
  const d = useDespesa(id)
  const navegar = useNavigate()
  if (d === undefined) return <Carregando />
  if (!d || d.deleted) return <Vazio titulo="Despesa não encontrada" />

  return (
    <>
      <Cabecalho
        titulo="Editar despesa"
        subtitulo={nomeCompetencia(d.competencia)}
        voltar={`/mes/${d.competencia}`}
        acoes={
          <Button
            variant="destructive"
            size="icon"
            aria-label="Excluir despesa"
            onClick={async () => {
              await excluir('despesas', d.id)
              toast('Despesa excluída', { action: { label: 'Desfazer', onClick: () => void restaurar('despesas', d.id) } })
              navegar(`/mes/${d.competencia}`)
            }}
          >
            <Trash2 />
          </Button>
        }
      />
      <FormDespesa
        key={d.id}
        inicial={d}
        salva
        aoAnexar={async (fs) => {
          try {
            for (const f of fs) await anexarArquivo(d.id, f, f.name)
            toast.success('Anexo incluído.')
          } catch {
            toast.error('Não foi possível guardar o anexo neste aparelho. Tente de novo.')
          }
        }}
        aoSalvar={async (nova) => {
          await salvar('despesas', nova)
          toast.success('Despesa salva.')
          navegar(`/mes/${nova.competencia}`)
        }}
      />
    </>
  )
}

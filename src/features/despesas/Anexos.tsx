import { Camera, FileUp, Paperclip, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ACCEPT_ANEXO, tipoDoAnexo } from '@/domain/anexos'
import { excluir, useAnexos } from '@/data/repositorio'
import { obterArquivo } from '@/data/sync'

/** Comprime fotos antes de guardar/enviar (as notas ficam legíveis e o arquivo, leve). */
export async function prepararArquivo(f: File): Promise<File> {
  if (!f.type.startsWith('image/') || f.size < 400_000) return f
  const { default: comprimir } = await import('browser-image-compression')
  try {
    // useWebWorker: false — com worker, a biblioteca baixa o próprio código de um CDN externo
    // (cdn.jsdelivr.net), o que exigiria liberar script de terceiro na CSP e avisaria o CDN a cada anexo.
    return await comprimir(f, { maxSizeMB: 1, maxWidthOrHeight: 2200, useWebWorker: false, initialQuality: 0.85 })
  } catch {
    return f
  }
}

function Seletores({ aoEscolher }: { aoEscolher: (fs: File[]) => void }) {
  const camera = useRef<HTMLInputElement>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  const tratar = async (lista: FileList | null) => {
    if (!lista?.length) return
    const aceitos = [...lista].filter((f) => tipoDoAnexo(f.name, f.type))
    for (const f of [...lista].filter((x) => !aceitos.includes(x))) toast.error(`"${f.name}" não foi anexado: use PDF ou foto (JPG, PNG, HEIC, WEBP…).`)
    if (!aceitos.length) return
    const prontos = await Promise.all(aceitos.map(prepararArquivo))
    aoEscolher(prontos)
  }
  return (
    <div className="flex flex-wrap gap-2">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void tratar(e.target.files); e.target.value = '' }} aria-label="Tirar foto da nota" />
      <input ref={arquivo} type="file" accept={ACCEPT_ANEXO} multiple className="hidden" onChange={(e) => { void tratar(e.target.files); e.target.value = '' }} aria-label="Escolher arquivo" />
      <Button type="button" variant="outline" onClick={() => camera.current?.click()}><Camera aria-hidden /> Foto da nota</Button>
      <Button type="button" variant="outline" onClick={() => arquivo.current?.click()}><FileUp aria-hidden /> Arquivo (PDF/imagem)</Button>
    </div>
  )
}

/** Anexos de uma despesa já salva (gravados na hora). */
export function AnexosSalvos({ despesaId, aoAdicionar }: { despesaId: string; aoAdicionar: (fs: File[]) => void }) {
  const anexos = useAnexos(despesaId)
  return (
    <div className="grid gap-2">
      <ul className="grid gap-1">
        {anexos.map((a) => (
          <li key={a.id} className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-1 text-sm">
            <Paperclip className="size-4 shrink-0" aria-hidden />
            <button
              type="button"
              className="min-h-11 flex-1 truncate text-left text-primary underline-offset-4 hover:underline"
              onClick={async () => {
                const b = await obterArquivo(a.id)
                if (!b) return toast.error('Arquivo indisponível offline.')
                window.open(URL.createObjectURL(b), '_blank', 'noopener')
              }}
            >
              {a.nome}
            </button>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${a.nome}`} onClick={() => void excluir('anexos', a.id)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <Seletores aoEscolher={aoAdicionar} />
    </div>
  )
}

/** Anexos de uma despesa ainda não salva (ficam em memória até salvar). */
export function AnexosPendentes({ arquivos, setArquivos }: { arquivos: File[]; setArquivos: (fs: File[]) => void }) {
  return (
    <div className="grid gap-2">
      <ul className="grid gap-1">
        {arquivos.map((f, i) => (
          <li key={i} className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-1 text-sm">
            <Paperclip className="size-4" aria-hidden /> <span className="flex-1 truncate">{f.name}</span>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${f.name}`} onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <Seletores aoEscolher={(fs) => setArquivos([...arquivos, ...fs])} />
    </div>
  )
}

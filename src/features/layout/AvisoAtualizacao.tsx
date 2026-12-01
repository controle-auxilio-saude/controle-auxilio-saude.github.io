import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** Mostra "Nova versão disponível – atualizar" quando o service worker detecta atualização. */
export function AvisoAtualizacao() {
  const {
    needRefresh: [precisaAtualizar],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })

  useEffect(() => {
    if (!precisaAtualizar) return
    toast('Nova versão disponível', {
      id: 'atualizacao',
      duration: Infinity,
      action: { label: 'Atualizar', onClick: () => void updateServiceWorker(true) },
    })
  }, [precisaAtualizar, updateServiceWorker])
  return null
}

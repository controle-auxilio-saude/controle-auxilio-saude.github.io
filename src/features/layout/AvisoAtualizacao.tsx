import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

const INTERVALO_VERIFICACAO = 30 * 60_000

/**
 * Mostra "Nova versão disponível – atualizar" quando o service worker detecta atualização.
 * Procura versão nova ao abrir, a cada 30 min e quando a janela volta a ficar visível
 * (o app instalado costuma ficar aberto por muito tempo).
 */
export function AvisoAtualizacao() {
  const {
    needRefresh: [precisaAtualizar],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_url, registro) {
      if (!registro) return
      const verificar = () => {
        if (navigator.onLine && !registro.installing) void registro.update().catch(() => {})
      }
      setInterval(verificar, INTERVALO_VERIFICACAO)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verificar()
      })
    },
  })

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

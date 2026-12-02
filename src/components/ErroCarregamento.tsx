import { Component, type ReactNode } from 'react'

/**
 * Se uma parte do app não carregar (sem internet no primeiro uso, ou uma aba antiga aberta durante
 * uma atualização do site), mostra uma mensagem com "Recarregar" em vez de uma tela em branco.
 */
export class ErroCarregamento extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false }
  static getDerivedStateFromError() {
    return { erro: true }
  }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div role="alert" className="mx-auto max-w-md p-6 text-center">
        <p className="mb-2 font-semibold">Não foi possível abrir esta tela.</p>
        <p className="mb-4 text-sm text-muted-foreground">Verifique a internet ou recarregue o app. Seus dados continuam salvos no aparelho.</p>
        <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-lg bg-primary px-5 font-medium text-primary-foreground">Recarregar</button>
      </div>
    )
  }
}

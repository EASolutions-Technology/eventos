import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  aoRecarregar?: () => void
}

/** Se qualquer tela quebrar, mostra uma mensagem em vez de deixar a página em branco. */
export default class ErroGeral extends Component<Props, { quebrou: boolean }> {
  state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  render() {
    if (!this.state.quebrou) return this.props.children
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Portal do casamento</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        <p role="alert">Algo deu errado ao abrir esta página. Recarregue; se continuar, avise os noivos.</p>
        <div>
          <button type="button" onClick={() => (this.props.aoRecarregar ?? (() => window.location.reload()))()}>
            Recarregar a página
          </button>
        </div>
      </main>
    )
  }
}

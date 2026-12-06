import { usarInstalacao } from '../../instalacao'

/** Oferece instalar o portal como aplicativo; some quando já está instalado. */
export default function InstalarApp() {
  const instalacao = usarInstalacao()
  if (instalacao.modo === 'botao') {
    return (
      <button type="button" className="botao--secundario" onClick={instalacao.instalar}>
        Instalar aplicativo
      </button>
    )
  }
  if (instalacao.modo === 'ios') {
    return (
      <p className="instalar__dica">
        Para usar como aplicativo no iPhone: toque em <strong>Compartilhar</strong> e depois em{' '}
        <strong>Adicionar à Tela de Início</strong>. Depois, abra o app e cole o link do seu convite.
      </p>
    )
  }
  return null
}

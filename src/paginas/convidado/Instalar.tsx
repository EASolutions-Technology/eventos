import { usarInstalacao } from '../../instalacao'

/** Página do link "/instalar": um endereço só para mandar a quem quiser o app no celular. */
export default function Instalar() {
  const instalacao = usarInstalacao()
  return (
    <main className="inicio inicio--estado instalar">
      <p className="eyebrow">Alisson &amp; Thais · Aplicativo</p>
      <h1 className="inicio__nome">Instalar o aplicativo</h1>

      {instalacao.modo === 'instalado' && (
        <>
          <p>O aplicativo já está instalado neste aparelho.</p>
          <a className="botao" href="#/">Abrir o portal</a>
        </>
      )}

      {instalacao.modo === 'botao' && (
        <>
          <p>Toque no botão abaixo e confirme. O ícone aparece na tela inicial do celular.</p>
          <button type="button" onClick={instalacao.instalar}>Instalar aplicativo</button>
        </>
      )}

      {instalacao.modo === 'ios' && (
        <>
          <p>No iPhone, a instalação é feita pelo próprio navegador:</p>
          <ol className="instalar__passos">
            <li>Abra esta página no <strong>Safari</strong>.</li>
            <li>Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong> e depois <strong>Adicionar</strong>.</li>
            <li>Abra o app pelo ícone e cole o link do seu convite, se tiver recebido um.</li>
          </ol>
        </>
      )}

      {instalacao.modo === 'manual' && (
        <>
          <p>Se o botão de instalar não aparecer, use o menu do navegador:</p>
          <ol className="instalar__passos">
            <li>Abra esta página no <strong>Chrome</strong>.</li>
            <li>Toque no menu <strong>⋮</strong> no canto superior direito.</li>
            <li>Escolha <strong>Instalar app</strong> (ou <strong>Adicionar à tela inicial</strong>).</li>
          </ol>
          <p className="instalar__dica">Se essas opções não aparecerem, o aplicativo talvez já esteja instalado: procure o ícone na tela inicial.</p>
        </>
      )}

      {instalacao.modo !== 'instalado' && <a className="botao botao--secundario" href="#/">Continuar pelo navegador</a>}
    </main>
  )
}

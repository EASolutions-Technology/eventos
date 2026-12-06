import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErroGeral from './ErroGeral'
import { capturarPedidoInstalacao } from './instalacao'
import './theme.css'

capturarPedidoInstalacao()

// Quando uma nova versão do PWA assume o controle, recarrega uma única vez para sair do cache antigo.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let recarregou = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregou) return
    recarregou = true
    window.location.reload()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErroGeral>
      <App />
    </ErroGeral>
  </StrictMode>,
)

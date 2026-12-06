import { HashRouter, Route, Routes } from 'react-router-dom'
import Confirmacao from './paginas/convidado/Confirmacao'
import Inicio from './paginas/convidado/Inicio'
import Painel from './paginas/painel/Painel'
import type { ConfigPublica } from './domain/tipos'

// Dados de exemplo até a Tarefa 5 ligar o Firestore. Nada real aqui.
const configExemplo: ConfigPublica = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
  mensagem: 'Vai ser um dia para estar junto de quem a gente gosta.',
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/c/:token" element={<Confirmacao />} />
        <Route path="/painel/*" element={<Painel />} />
        <Route path="*" element={<Inicio config={configExemplo} />} />
      </Routes>
    </HashRouter>
  )
}

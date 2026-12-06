import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import Confirmacao from './paginas/convidado/Confirmacao'
import Ingresso from './paginas/convidado/Ingresso'
import InicioPublico from './paginas/convidado/InicioPublico'
import Instalar from './paginas/convidado/Instalar'
import Presentes from './paginas/convidado/Presentes'

// Painel e portaria são carregados só quando abertos (exceljs e leitor de QR não entram no pacote do convidado).
const Painel = lazy(() => import('./paginas/painel/Painel'))
const Portaria = lazy(() => import('./paginas/portaria/Portaria'))

export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<p role="status">Carregando…</p>}>
        <Routes>
          <Route path="/c/:token" element={<Confirmacao />} />
          <Route path="/c/:token/presentes" element={<Presentes />} />
          <Route path="/c/:token/ingresso" element={<Ingresso />} />
          <Route path="/painel/*" element={<Painel />} />
          <Route path="/portaria" element={<Portaria />} />
          <Route path="/instalar" element={<Instalar />} />
          <Route path="*" element={<InicioPublico />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}

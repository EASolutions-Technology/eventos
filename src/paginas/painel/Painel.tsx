import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { sair } from '../../data/auth'
import Aprovacoes from './Aprovacoes'
import Convidados from './Convidados'
import Acesso from './Acesso'
import Evento from './Evento'
import Importar from './Importar'
import Presenca from './Presenca'
import PresentesAdmin from './PresentesAdmin'

const MENU = [
  { para: 'presenca', rotulo: 'Presença' },
  { para: 'convidados', rotulo: 'Convidados' },
  { para: 'aprovacoes', rotulo: 'Aprovações' },
  { para: 'presentes', rotulo: 'Presentes' },
  { para: 'importar', rotulo: 'Importar' },
  { para: 'evento', rotulo: 'Evento' },
]

export default function Painel() {
  return (
    <Acesso exigir="noivo">
      <header className="painel__barra">
        <div className="painel__barra-topo">
          <div className="painel__identidade">
            <span className="painel__marca">Alisson &amp; Thais</span>
            <span className="painel__submarca">Painel</span>
          </div>
          <div className="painel__atalhos-topo">
            <Link className="botao botao--secundario" to="/portaria">Portaria</Link>
            <button type="button" className="confirmacao__discreto" onClick={() => sair()}>Sair</button>
          </div>
        </div>
        <nav className="painel__menu" aria-label="Painel dos noivos">
          {MENU.map((m) => (
            <NavLink key={m.para} to={`/painel/${m.para}`}>{m.rotulo}</NavLink>
          ))}
        </nav>
      </header>
      <Routes>
        <Route path="presenca" element={<Presenca />} />
        <Route path="convidados" element={<Convidados />} />
        <Route path="aprovacoes" element={<Aprovacoes />} />
        <Route path="presentes" element={<PresentesAdmin />} />
        <Route path="importar" element={<Importar />} />
        <Route path="evento" element={<Evento />} />
        <Route path="*" element={<Navigate to="/painel/presenca" replace />} />
      </Routes>
    </Acesso>
  )
}

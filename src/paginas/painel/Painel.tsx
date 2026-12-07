import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { sair } from '../../data/auth'
import { usarEventoAtual } from '../../data/escopo'
import { evento as lerEventoCabecalho, TIPOS_EVENTO } from '../../data/eventos'
import EscolhaEvento from '../EscolhaEvento'
import Aprovacoes from './Aprovacoes'
import Pessoas from './Pessoas'
import CadastroFamilia from './CadastroFamilia'
import Convidados from './Convidados'
import Acesso, { usarEmailLogado } from './Acesso'
import Evento from './Evento'
import Eventos from './Eventos'
import Presenca from './Presenca'
import PresentesAdmin from './PresentesAdmin'

const Icone = ({ d }: { d: string }) => (
  <svg className="painel__icone" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const MENU: { para: string; rotulo: string; icone: ReactNode }[] = [
  { para: 'presenca', rotulo: 'Presença', icone: <Icone d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /> },
  { para: 'convidados', rotulo: 'Convidados', icone: <Icone d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /> },
  { para: 'aprovacoes', rotulo: 'Aprovações', icone: <Icone d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8.5 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6" /> },
  { para: 'presentes', rotulo: 'Presentes', icone: <Icone d="M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" /> },
  { para: 'eventos', rotulo: 'Eventos', icone: <Icone d="M12 5v14M5 12h14" /> },
  { para: 'pessoas', rotulo: 'Pessoas', icone: <Icone d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /> },
  { para: 'evento', rotulo: 'Evento', icone: <Icone d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /> },
]

function iniciaisDe(titulo: string): string {
  const palavras = titulo
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 1 && !['de', 'da', 'do', 'dos', 'das', 'e'].includes(p.toLowerCase()))
  if (palavras.length >= 2) return `${palavras[0][0]}${palavras[1][0]}`.toUpperCase()
  return (palavras[0] ?? 'EV').slice(0, 2).toUpperCase()
}

export default function Painel() {
  return (
    <Acesso exigir="noivo">
      <PainelAberto />
    </Acesso>
  )
}

function PainelAberto() {
  const email = usarEmailLogado()
  const eventoId = usarEventoAtual()
  const [cabecalho, setCabecalho] = useState<{ titulo: string; subtitulo: string }>({
    titulo: 'Portal de Eventos',
    subtitulo: 'Painel de gestão',
  })

  useEffect(() => {
    let vivo = true
    lerEventoCabecalho(eventoId)
      .then((dados) => {
        if (!vivo) return
        if (!dados) {
          setCabecalho({ titulo: 'Portal de Eventos', subtitulo: 'Painel de gestão' })
          return
        }
        const titulo = typeof dados.titulo === 'string' && dados.titulo.trim() ? dados.titulo.trim() : 'Portal de Eventos'
        const tipoRotulo = TIPOS_EVENTO.find((t) => t.valor === dados.tipo)?.rotulo
        setCabecalho({ titulo, subtitulo: tipoRotulo ? `${tipoRotulo} · Painel` : 'Painel de gestão' })
      })
      .catch(() => {
        if (vivo) setCabecalho({ titulo: 'Portal de Eventos', subtitulo: 'Painel de gestão' })
      })
    return () => {
      vivo = false
    }
  }, [eventoId])

  return (
    <div className="painel__shell">
      <aside className="painel__barra">
        <div className="painel__barra-topo">
          <div className="painel__identidade">
            <span className="painel__monograma" aria-hidden="true">{iniciaisDe(cabecalho.titulo)}</span>
            <div className="painel__identidade-texto">
              <span className="painel__marca">{cabecalho.titulo}</span>
              <span className="painel__submarca">{cabecalho.subtitulo}</span>
            </div>
          </div>
          <div className="painel__atalhos-mobile">
            <Link className="botao botao--secundario" to="/portaria">Portaria</Link>
            <button type="button" className="confirmacao__discreto" onClick={() => sair()}>Sair</button>
          </div>
        </div>

        <div className="painel__seletor-evento">
          <EscolhaEvento email={email} />
        </div>

        <nav className="painel__menu" aria-label="Painel dos noivos">
          {MENU.map((m) => (
            <NavLink key={m.para} to={`/painel/${m.para}`}>
              {m.icone}
              <span>{m.rotulo}</span>
            </NavLink>
          ))}
        </nav>

        <div className="painel__rodape">
          <Link className="botao botao--secundario" to="/portaria">Abrir Portaria</Link>
          <Link className="botao confirmacao__discreto" to="/">Ver página inicial</Link>
          <button type="button" className="confirmacao__discreto" onClick={() => sair()}>Sair da conta</button>
        </div>
      </aside>

      <div className="painel__conteudo" key={eventoId}>
        <Routes>
          <Route path="presenca" element={<Presenca />} />
          <Route path="convidados" element={<Convidados />} />
          <Route path="convidados/nova" element={<CadastroFamilia />} />
          <Route path="convidados/:token" element={<CadastroFamilia />} />
          <Route path="aprovacoes" element={<Aprovacoes />} />
          <Route path="presentes" element={<PresentesAdmin />} />
          <Route path="eventos" element={<Eventos />} />
          <Route path="pessoas" element={<Pessoas />} />
          <Route path="evento" element={<Evento />} />
          <Route path="*" element={<Navigate to="/painel/presenca" replace />} />
        </Routes>
      </div>
    </div>
  )
}

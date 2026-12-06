import { createContext, useContext, useState, type ReactNode } from 'react'
import { entrarComGoogle, sair, usarSessao, type Papel } from '../../data/auth'
import EscolhaEvento from '../EscolhaEvento'

const EmailLogado = createContext('')
/** E-mail de quem está logado, para as telas do painel (sem abrir outra escuta de login). */
export const usarEmailLogado = () => useContext(EmailLogado)

/** Só mostra o conteúdo para quem tem o papel exigido, no evento escolhido. */
export default function Acesso({ exigir, children }: { exigir: Papel | Papel[]; children: ReactNode }) {
  const sessao = usarSessao()
  const [erro, setErro] = useState('')

  if (sessao.estado === 'carregando') {
    return (
      <main className="painel__aviso">
        <p className="eyebrow">Alisson &amp; Thais</p>
        <p role="status">Verificando acesso…</p>
      </main>
    )
  }

  if (sessao.estado === 'deslogado') {
    return (
      <main className="painel__aviso">
        <p className="eyebrow">Alisson &amp; Thais · 2028</p>
        <h1>Área dos noivos</h1>
        <p>Entre com a conta Google autorizada para gerenciar convidados, confirmações, presentes e portaria.</p>
        <button type="button" onClick={async () => setErro((await entrarComGoogle()) ?? '')}>Entrar com Google</button>
        {(erro || sessao.erro) && <p role="alert">{erro || sessao.erro}</p>}
      </main>
    )
  }
  const aceitos = Array.isArray(exigir) ? exigir : [exigir]
  if (sessao.papel === null || !aceitos.includes(sessao.papel)) {
    return (
      <main className="painel__aviso">
        <p className="eyebrow">Permissão necessária</p>
        <h1>Acesso não autorizado</h1>
        <p>{sessao.erro ?? `A conta ${sessao.email} não tem permissão para este evento.`}</p>
        <EscolhaEvento email={sessao.email} />
        <button type="button" className="botao--secundario" onClick={() => sair()}>Sair</button>
      </main>
    )
  }
  return <EmailLogado.Provider value={sessao.email}>{children}</EmailLogado.Provider>
}

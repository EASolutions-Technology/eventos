import { createContext, useContext, useState, type ReactNode } from 'react'
import { entrarComGoogle, sair, usarSessao, type Papel } from '../../data/auth'
import { migrarCasamento } from '../../data/migracao'
import EscolhaEvento from '../EscolhaEvento'

const EmailLogado = createContext('')
/** E-mail de quem está logado, para as telas do painel (sem abrir outra escuta de login). */
export const usarEmailLogado = () => useContext(EmailLogado)

/** Só mostra o conteúdo para quem tem o papel exigido, no evento escolhido. */
export default function Acesso({ exigir, children }: { exigir: Papel | Papel[]; children: ReactNode }) {
  const sessao = usarSessao()
  const [erro, setErro] = useState('')
  const [migrando, setMigrando] = useState(false)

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
    const email = sessao.email
    // Sem acesso ao evento ainda (ex.: casamento antes da migração): o noivo copia os dados daqui.
    // As regras só deixam a migração a quem já está autorizado como noivo no sistema antigo.
    const podeMigrar = aceitos.includes('noivo')
    async function migrar() {
      setMigrando(true)
      setErro('')
      try {
        await migrarCasamento(email)
        window.location.reload()
      } catch {
        setErro('Não foi possível migrar. Confira se esta conta é de um dos noivos e tente de novo.')
        setMigrando(false)
      }
    }
    return (
      <main className="painel__aviso">
        <p className="eyebrow">Permissão necessária</p>
        <h1>Acesso não autorizado</h1>
        <p>{sessao.erro ?? `A conta ${email} não tem permissão para este evento.`}</p>
        <EscolhaEvento email={email} />
        {podeMigrar && (
          <section className="painel__aviso-bloco" aria-label="Migrar o casamento">
            <p>
              Se você é um dos noivos e ainda não copiou o casamento para o novo sistema, faça isso agora.
              Os dados atuais são copiados; nada é apagado.
            </p>
            <button type="button" className="botao" onClick={migrar} disabled={migrando}>
              {migrando ? 'Migrando…' : 'Migrar o casamento'}
            </button>
            {erro && <p role="alert">{erro}</p>}
          </section>
        )}
        <button type="button" className="botao--secundario" onClick={() => sair()}>Sair</button>
      </main>
    )
  }
  return <EmailLogado.Provider value={sessao.email}>{children}</EmailLogado.Provider>
}

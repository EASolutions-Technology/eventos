import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { extrairToken } from '../../domain/links'
import { abertoComoApp } from '../../instalacao'
import InstalarApp from './InstalarApp'

export const CHAVE_ULTIMO_CONVITE = 'ultimoConvite'

/** No app do iPhone o armazenamento é separado do Safari: o convidado cola o link recebido para abrir o convite. */
function ColarConvite() {
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  return (
    <form
      className="inicio__colar"
      onSubmit={(e) => {
        e.preventDefault()
        const token = extrairToken(texto)
        if (!token) return setErro('Não encontrei um convite nesse texto. Cole o link completo que você recebeu.')
        navegar(`/c/${token}`)
      }}
    >
      <label htmlFor="colar-convite">Link do seu convite</label>
      <input id="colar-convite" value={texto} placeholder="Cole aqui o link recebido no WhatsApp" autoComplete="off" onChange={(e) => { setTexto(e.target.value); setErro('') }} />
      <button type="submit">Abrir convite</button>
      {erro && <p role="alert">{erro}</p>}
    </form>
  )
}

/**
 * Página inicial do portal de eventos (sem token). Não mostra dados de nenhum evento:
 * cada convite abre pelo link pessoal recebido, e a área de organização pelo botão abaixo.
 */
export default function InicioPublico() {
  // O app instalado abre sem o token: lembra o último convite aberto neste aparelho.
  const comoApp = abertoComoApp()
  let convite: string | null = null
  try {
    convite = comoApp ? localStorage.getItem(CHAVE_ULTIMO_CONVITE) : null
  } catch {
    convite = null
  }
  const temConvite = convite !== null && /^[0-9A-Za-z]{32}$/.test(convite)
  const temConviteComPrefixo = convite !== null && /^[a-z0-9][a-z0-9-]{2,39}\.[0-9A-Za-z]{32}$/.test(convite)
  const guardado = temConvite || temConviteComPrefixo

  return (
    <main className="inicio inicio--estado">
      <p className="eyebrow">Portal de eventos</p>
      <h1 className="inicio__nome">Seu convite</h1>
      <p className="inicio__mensagem">
        {guardado
          ? 'Abra o convite que você guardou neste aparelho.'
          : 'Abra o link pessoal que você recebeu para confirmar sua presença.'}
      </p>
      <footer className="inicio__rodape">
        {guardado && <a className="botao" href={`#/c/${convite}`}>Abrir meu convite</a>}
        {comoApp && !guardado && <ColarConvite />}
        <a className="botao botao--secundario" href="#/painel/presenca">Área de organização</a>
        <InstalarApp />
      </footer>
    </main>
  )
}

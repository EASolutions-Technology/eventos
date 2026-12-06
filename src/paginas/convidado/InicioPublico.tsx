import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ouvirConfigPublica } from '../../data/convidado'
import { extrairToken } from '../../domain/links'
import type { ConfigPublica } from '../../domain/tipos'
import { abertoComoApp } from '../../instalacao'
import Inicio from './Inicio'
import InstalarApp from './InstalarApp'

export const CHAVE_ULTIMO_CONVITE = 'ultimoConvite'

const CONFIG_PADRAO: ConfigPublica = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
  mensagem: 'Em breve, mais informações sobre o casamento. Assim que os convites forem liberados, cada família receberá seu link pessoal para confirmar presença.',
}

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

/** Página inicial pública (sem token). Nunca fica em branco: carregando, erro e prévia padrão têm conteúdo. */
export default function InicioPublico() {
  const [config, setConfig] = useState<ConfigPublica | null | undefined>(undefined)
  const [erro, setErro] = useState(false)
  useEffect(() => ouvirConfigPublica(setConfig, () => setErro(true)), [])

  // O app instalado abre sem o token: lembra o último convite aberto neste aparelho.
  const comoApp = abertoComoApp()
  let convite: string | null = null
  try {
    convite = comoApp ? localStorage.getItem(CHAVE_ULTIMO_CONVITE) : null
  } catch {
    convite = null
  }
  const temConvite = convite !== null && /^[0-9A-Za-z]{32}$/.test(convite)
  const acoes = (
    <footer className="inicio__rodape">
      {temConvite && <a className="botao" href={`#/c/${convite}`}>Abrir meu convite</a>}
      {comoApp && !temConvite && <ColarConvite />}
      <a className="botao botao--secundario" href="#/painel/presenca">Área dos noivos</a>
      <InstalarApp />
    </footer>
  )

  if (erro) {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Portal do casamento</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        <p role="alert" className="aviso aviso--erro">Não foi possível carregar as informações. Tente de novo em instantes.</p>
        {acoes}
      </main>
    )
  }
  if (config === undefined) {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Portal do casamento</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        <p role="status" className="estado-carregando">Carregando…</p>
      </main>
    )
  }
  if (config === null) {
    return <Inicio config={CONFIG_PADRAO}>{acoes}</Inicio>
  }
  return <Inicio config={config}>{acoes}</Inicio>
}

import { useEffect, useState } from 'react'
import { ouvirConfigPublica } from '../../data/convidado'
import type { ConfigPublica } from '../../domain/tipos'
import Inicio from './Inicio'

export const CHAVE_ULTIMO_CONVITE = 'ultimoConvite'

const CONFIG_PADRAO: ConfigPublica = {
  dataCivil: '2028-10-21',
  igrejaData: '2028-10-28T11:00:00-03:00',
  festaHora: '12:00',
  roteiro: [],
  mensagem: 'Em breve, mais informações sobre o casamento. Assim que os convites forem liberados, cada família receberá seu link pessoal para confirmar presença.',
}

/** Página inicial pública (sem token). Nunca fica em branco: carregando, erro e prévia padrão têm conteúdo. */
export default function InicioPublico() {
  const [config, setConfig] = useState<ConfigPublica | null | undefined>(undefined)
  const [erro, setErro] = useState(false)
  useEffect(() => ouvirConfigPublica(setConfig, () => setErro(true)), [])

  // O app instalado abre sem o token: lembra o último convite aberto neste aparelho.
  let convite: string | null = null
  try {
    convite = window.matchMedia?.('(display-mode: standalone)').matches ? localStorage.getItem(CHAVE_ULTIMO_CONVITE) : null
  } catch {
    convite = null
  }
  const acoes = (
    <footer className="inicio__rodape">
      {convite && /^[0-9A-Za-z]{32}$/.test(convite) && (
        <a className="botao" href={`#/c/${convite}`}>Abrir meu convite</a>
      )}
      <a className="botao botao--secundario" href="#/painel/presenca">Área dos noivos</a>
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

import { useEffect, useState } from 'react'
import { ouvirConfigPublica } from '../../data/convidado'
import type { ConfigPublica } from '../../domain/tipos'
import Inicio from './Inicio'

export const CHAVE_ULTIMO_CONVITE = 'ultimoConvite'

/** Página inicial pública (sem token). Nunca fica em branco: carregando, erro e "em breve" têm texto. */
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
  const botao = convite && /^[0-9A-Za-z]{32}$/.test(convite) && (
    <div className="inicio__retorno">
      <a className="botao" href={`#/c/${convite}`}>Abrir meu convite</a>
    </div>
  )

  if (erro) {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Portal do casamento</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        <p role="alert" className="aviso aviso--erro">Não foi possível carregar as informações. Tente de novo em instantes.</p>
        {botao}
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
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Outubro de 2028</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        <p className="inicio__mensagem">Em breve, mais informações sobre o casamento.</p>
        {botao}
      </main>
    )
  }
  return <Inicio config={config}>{botao}</Inicio>
}

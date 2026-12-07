import { useEffect, useState, type FormEvent } from 'react'
import { usarEventoAtual } from '../../data/escopo'
import { definirAdministrador, listarAdministradores, retirarAdministrador } from '../../data/eventos'
import {
  bloqueioDeMudanca,
  normalizarEmail,
  PAPEIS,
  validarNovoAdministrador,
  type Administrador,
  type PapelAcesso,
} from '../../domain/acessos'
import Acesso, { usarEmailLogado } from './Acesso'

const rotuloPapel = (p: PapelAcesso) => PAPEIS.find((x) => x.valor === p)?.rotulo ?? p

function Tela() {
  const evento = usarEventoAtual()
  const eu = usarEmailLogado()
  const [lista, setLista] = useState<Administrador[] | null>(null)
  const [erros, setErros] = useState<string[]>([])
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<PapelAcesso>('noivo')
  const [ocupado, setOcupado] = useState(false)

  async function carregar() {
    try {
      setLista(await listarAdministradores(evento))
    } catch {
      setErros(['Não foi possível carregar os administradores.'])
    }
  }

  useEffect(() => {
    setLista(null)
    void carregar()
  }, [evento])

  async function gravar(acao: () => Promise<void>) {
    setOcupado(true)
    setErros([])
    try {
      await acao()
      await carregar()
    } catch {
      setErros(['Não foi possível gravar. Confira a conexão e tente de novo.'])
    } finally {
      setOcupado(false)
    }
  }

  function mudarPapel(a: Administrador, novo: PapelAcesso) {
    if (!lista) return
    const bloqueio = bloqueioDeMudanca(lista, a.email, novo)
    if (bloqueio) return setErros([bloqueio])
    return gravar(() => definirAdministrador(evento, a.email, novo))
  }

  function retirar(a: Administrador) {
    if (!lista) return
    const bloqueio = bloqueioDeMudanca(lista, a.email, 'retirar')
    if (bloqueio) return setErros([bloqueio])
    const eVoce = a.email === eu
    const pergunta = eVoce
      ? 'Retirar o seu próprio acesso a este evento? Você deixa de ver este evento.'
      : `Retirar o acesso de ${a.email}? Esta conta deixa de ver este evento.`
    if (!window.confirm(pergunta)) return
    return gravar(() => retirarAdministrador(evento, a.email))
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    const problemas = validarNovoAdministrador(email, papel)
    if (problemas.length) return setErros(problemas)
    const alvo = normalizarEmail(email)
    if (lista) {
      const bloqueio = bloqueioDeMudanca(lista, alvo, papel)
      if (bloqueio) return setErros([bloqueio])
    }
    await gravar(async () => {
      await definirAdministrador(evento, alvo, papel)
      setEmail('')
    })
  }

  return (
    <main className="administradores">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Quem acessa este evento</p>
          <h1>Administradores</h1>
        </div>
      </div>
      <p className="convidados__resumo">
        Noivos administram tudo neste evento. A portaria só confere a entrada. Cada pessoa entra com a própria conta Google,
        usando o e-mail cadastrado aqui.
      </p>

      {erros.length > 0 && (
        <div role="alert" className="cadastro__erros">
          {erros.map((m) => <p key={m}>{m}</p>)}
        </div>
      )}

      {lista === null && erros.length === 0 && <p role="status" className="estado-carregando">Carregando…</p>}

      {lista && (
        <ul className="administradores__lista" aria-label="Quem administra este evento">
          {lista.map((a) => (
            <li key={a.email} className="convidados__membro">
              <span>
                <strong>{a.email}</strong>
                {a.email === eu && <span className="convidados__resumo"> · você</span>}
              </span>
              <span className="administradores__acoes">
                <select
                  aria-label={`Papel de ${a.email}`}
                  value={a.papel}
                  disabled={ocupado}
                  onChange={(e) => mudarPapel(a, e.target.value as PapelAcesso)}
                >
                  {PAPEIS.map((p) => <option key={p.valor} value={p.valor}>{rotuloPapel(p.valor)}</option>)}
                </select>
                <button type="button" className="botao--perigo" disabled={ocupado} aria-label={`Retirar ${a.email}`} onClick={() => retirar(a)}>
                  Retirar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form className="cadastro__bloco" onSubmit={adicionar} noValidate>
        <h2>Adicionar pessoa</h2>
        <div className="campo">
          <label htmlFor="adm-email">E-mail da conta Google</label>
          <input id="adm-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="adm-papel">Papel</label>
          <select id="adm-papel" value={papel} onChange={(e) => setPapel(e.target.value as PapelAcesso)}>
            {PAPEIS.map((p) => <option key={p.valor} value={p.valor}>{rotuloPapel(p.valor)}</option>)}
          </select>
        </div>
        <div className="cadastro__acoes">
          <button type="submit" className="botao" disabled={ocupado}>Adicionar</button>
        </div>
      </form>
    </main>
  )
}

export default function Administradores() {
  return (
    <Acesso exigir="noivo">
      <Tela />
    </Acesso>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { usarConfirmacao } from '../../componentes/ConfirmarAcao'
import {
  definirAdministrador,
  listarAdministradores,
  listarMeusEventos,
  retirarAdministrador,
  type EventoResumo,
} from '../../data/eventos'
import { bloqueioDeMudanca, emailValido, normalizarEmail, PAPEIS, type Administrador, type PapelAcesso } from '../../domain/acessos'
import { bloqueioDaCelula, montarPessoas } from '../../domain/pessoas'
import Acesso, { usarEmailLogado } from './Acesso'

const rotuloPapel = (p: PapelAcesso) => PAPEIS.find((x) => x.valor === p)?.rotulo ?? p
type Escolha = PapelAcesso | ''

function Tela() {
  const eu = usarEmailLogado()
  const [eventos, setEventos] = useState<EventoResumo[] | null>(null)
  const [porEvento, setPorEvento] = useState<Record<string, Administrador[]>>({})
  const [erros, setErros] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [novoEmail, setNovoEmail] = useState('')
  const [novoPapeis, setNovoPapeis] = useState<Record<string, Escolha>>({})
  const { pedir, dialogo } = usarConfirmacao()

  async function carregar() {
    try {
      // Só os eventos que você administra: as regras não deixam ler os acessos de outros.
      const meus = (await listarMeusEventos(eu)).filter((e) => e.papel === 'noivo')
      const listas = await Promise.all(meus.map((e) => listarAdministradores(e.id)))
      setPorEvento(Object.fromEntries(meus.map((e, i) => [e.id, listas[i]])))
      setEventos(meus)
    } catch {
      setErros(['Não foi possível carregar as pessoas.'])
    }
  }

  useEffect(() => {
    void carregar()
  }, [eu])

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

  async function mudar(email: string, evento: string, novo: PapelAcesso | null) {
    const bloqueio = bloqueioDaCelula(porEvento[evento] ?? [], email, novo)
    if (bloqueio) return setErros([bloqueio])
    if (novo === null && email === eu) {
      const titulo = eventos?.find((e) => e.id === evento)?.titulo ?? evento
      const ok = await pedir({
        titulo: `Retirar seu acesso a "${titulo}"?`,
        mensagem: 'Você deixará de visualizar e administrar este evento. Outro administrador precisará conceder acesso novamente caso queira voltar.',
        confirmar: 'Retirar meu acesso',
        perigo: true,
      })
      if (!ok) return
    }
    return gravar(() => (novo ? definirAdministrador(evento, email, novo) : retirarAdministrador(evento, email)))
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault()
    if (!emailValido(novoEmail)) return setErros(['Informe um e-mail válido.'])
    const escolhas = Object.entries(novoPapeis).filter((x): x is [string, PapelAcesso] => x[1] !== '')
    if (escolhas.length === 0) return setErros(['Escolha o papel dela em pelo menos um evento.'])
    const alvo = normalizarEmail(novoEmail)
    for (const [evento, papel] of escolhas) {
      const bloqueio = bloqueioDeMudanca(porEvento[evento] ?? [], alvo, papel)
      if (bloqueio) return setErros([bloqueio])
    }
    await gravar(async () => {
      for (const [evento, papel] of escolhas) await definirAdministrador(evento, alvo, papel)
      setNovoEmail('')
      setNovoPapeis({})
    })
  }

  if (eventos === null) {
    return (
      <main className="pessoas">
        <div className="painel__cabecalho">
          <div>
            <p className="eyebrow">Permissões por evento</p>
            <h1>Pessoas</h1>
          </div>
        </div>
        <p role="status" className="estado-carregando">Carregando…</p>
      </main>
    )
  }

  const pessoas = montarPessoas(porEvento)

  return (
    <main className="pessoas">
      <div className="painel__cabecalho">
        <div>
          <p className="eyebrow">Permissões por evento</p>
          <h1>Pessoas</h1>
        </div>
        <p className="convidados__resumo">
          {pessoas.length} {pessoas.length === 1 ? 'conta' : 'contas'} · {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'}
        </p>
      </div>
      <p className="painel__descricao">
        Cada pessoa tem um papel em cada evento: <strong>noivo</strong> administra tudo e <strong>portaria</strong> só
        confere a entrada. Sem acesso significa que ela não vê o evento. Cada pessoa entra com a própria conta Google,
        usando o e-mail cadastrado aqui.
      </p>

      {erros.length > 0 && (
        <div role="alert" className="cadastro__erros">
          {erros.map((m) => <p key={m}>{m}</p>)}
        </div>
      )}

      {eventos.length === 0 ? (
        <div className="painel__vazio">
          <p>Você não administra nenhum evento.</p>
        </div>
      ) : (
        <div className="pessoas__layout">
          <div className="pessoas__tabela-area">
            <table className="pessoas__tabela">
              <thead>
                <tr>
                  <th scope="col">Pessoa</th>
                  {eventos.map((ev) => <th scope="col" key={ev.id}>{ev.titulo}</th>)}
                </tr>
              </thead>
              <tbody>
                {pessoas.map((p) => (
                  <tr key={p.email}>
                    <th scope="row">
                      <span className="pessoas__conta">
                        <span className="pessoas__email">{p.email}</span>
                        {p.email === eu && <span className="selo selo--grupo">você</span>}
                      </span>
                    </th>
                    {eventos.map((ev) => (
                      <td key={ev.id}>
                        <select
                          aria-label={`Papel de ${p.email} em ${ev.titulo}`}
                          value={p.papeis[ev.id] ?? ''}
                          disabled={ocupado}
                          onChange={(e) => mudar(p.email, ev.id, (e.target.value || null) as PapelAcesso | null)}
                        >
                          <option value="">Sem acesso</option>
                          {PAPEIS.map((x) => <option key={x.valor} value={x.valor}>{rotuloPapel(x.valor)}</option>)}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form className="painel__form-cartao pessoas__form" onSubmit={adicionar} noValidate>
            <h2>Adicionar pessoa</h2>
            <div className="campo">
              <label htmlFor="pessoa-email">E-mail da conta Google</label>
              <input id="pessoa-email" type="email" placeholder="nome@gmail.com" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} />
            </div>
            {eventos.map((ev) => (
              <div className="campo" key={ev.id}>
                <label htmlFor={`pessoa-papel-${ev.id}`}>Papel em {ev.titulo}</label>
                <select
                  id={`pessoa-papel-${ev.id}`}
                  value={novoPapeis[ev.id] ?? ''}
                  onChange={(e) => setNovoPapeis({ ...novoPapeis, [ev.id]: e.target.value as Escolha })}
                >
                  <option value="">Sem acesso</option>
                  {PAPEIS.map((x) => <option key={x.valor} value={x.valor}>{rotuloPapel(x.valor)}</option>)}
                </select>
              </div>
            ))}
            <div className="cadastro__acoes">
              <button type="submit" className="botao" disabled={ocupado}>Salvar pessoa</button>
            </div>
          </form>
        </div>
      )}
      {dialogo}
    </main>
  )
}

export default function Pessoas() {
  return (
    <Acesso exigir="noivo">
      <Tela />
    </Acesso>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ouvirConfigPublica } from '../../data/convidado'
import { ouvirPresentes, ouvirReservasDaFamilia, reservar, type PresenteComVagas, type ReservaLida } from '../../data/presentes'
import { FalhaSalvar } from '../../domain/erros'
import { ehCasamento, marcaDoEvento } from '../../domain/tipoEvento'
import { modoDe } from '../../domain/presentes'
import { normalizarNome } from '../../domain/nome'
import { eventoDoToken, tokenValido } from '../../domain/token'
import type { ConfigPublica } from '../../domain/tipos'
import CartaoPresente from './CartaoPresente'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'

export default function Presentes() {
  const { token = '' } = useParams()
  const valido = tokenValido(token)
  const [presentes, setPresentes] = useState<PresenteComVagas[] | null>(null)
  const [reservas, setReservas] = useState<ReservaLida[]>([])
  const [config, setConfig] = useState<ConfigPublica | null>(null)
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => (valido ? ouvirPresentes({ todos: false, evento: eventoDoToken(token) }, setPresentes, () => setErro('Não foi possível carregar os presentes.')) : undefined), [valido, token])
  useEffect(() => (valido ? ouvirReservasDaFamilia(token, setReservas, () => setReservas([])) : undefined), [token, valido])
  useEffect(() => (valido ? ouvirConfigPublica(setConfig, () => setConfig(null), eventoDoToken(token)) : undefined), [valido, token])

  if (!valido) {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Convite indisponível</p>
        <p role="alert" className="confirmacao__invalido">{MSG_INVALIDO}</p>
      </main>
    )
  }

  async function reservarPresente(p: PresenteComVagas) {
    const limpo = normalizarNome(nome)
    setAviso('')
    if (limpo === null) return setErro('Informe seu nome para reservar (até 80 caracteres).')
    setErro('')
    setOcupado(true)
    try {
      const r = await reservar(token, p.id, limpo)
      if (r === 'esgotado') setErro('Este presente acabou de ser reservado.')
      else setAviso(`Presente reservado: ${p.titulo}. Obrigado!`)
    } catch (e) {
      setErro(e instanceof FalhaSalvar && e.motivo === 'invalido' ? MSG_INVALIDO : 'Não foi possível salvar. Tente novamente.')
    } finally {
      setOcupado(false)
    }
  }

  const titulo = (id: string) => presentes?.find((p) => p.id === id)?.titulo ?? 'Presente'
  // Só sugestões: ninguém reserva nem paga por aqui; a página mostra ideias e a numeração.
  const sugestoes = modoDe(config?.modoPresentes) === 'sugestoes'
  const campos: [string, string | undefined][] = [
    ['Roupa', config?.numeracaoRoupa],
    ['Calçado', config?.numeracaoCalcado],
    ['Brinquedos', config?.numeracaoBrinquedos],
  ]
  const numeracao = campos.filter((c): c is [string, string] => !!c[1]?.trim())

  return (
    <main className="inicio presentes">
      <nav className="convidado__topo" aria-label="Navegação do convite">
        <span className="convidado__marca">{marcaDoEvento(config)}</span>
        <div className="convidado__links">
          <Link className="convidado__link" to={`/c/${token}`}>Convite</Link>
          <span className="convidado__link convidado__link--ativo" aria-current="page">Presentes</span>
          <Link className="convidado__link" to={`/c/${token}/ingresso`}>Ingresso</Link>
        </div>
      </nav>

      <header className="pagina__cabecalho">
        <p className="pagina__voltar"><Link to={`/c/${token}`}>← Voltar à confirmação</Link></p>
        {sugestoes ? (
          <>
            <p className="eyebrow">Sugestões de presente</p>
            <h1 className="presentes__titulo">O que ela poderia ganhar</h1>
            <p className="pagina__subtitulo">São só ideias para ajudar na escolha. Não é preciso reservar nem pagar por aqui.</p>
          </>
        ) : (
          <>
            <p className="eyebrow">{config && ehCasamento(config.tipo) ? 'Lista do casal' : 'Presentes'}</p>
            <h1 className="presentes__titulo">Lista de presentes</h1>
            <p className="pagina__subtitulo">Escolha um presente e reserve para os outros convidados saberem. O pagamento é feito direto, por Pix ou na loja; nada é cobrado aqui.</p>
          </>
        )}
      </header>

      {numeracao.length > 0 && (
        <section className="presentes__numeracao" aria-label="Numeração">
          <p className="eyebrow">Numeração</p>
          <dl>
            {numeracao.map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!sugestoes && config?.pixChave && (
        <section className="presentes__pix" aria-label="Pix">
          <div className="presentes__pix-dados">
            <p className="eyebrow">Transferência via Pix</p>
            <p>Pix{config.pixNome ? ` de ${config.pixNome}` : ''}: <strong className="presentes__chave">{config.pixChave}</strong></p>
          </div>
          <button type="button" className="botao--secundario" onClick={async () => { try { await navigator.clipboard.writeText(config.pixChave!); setCopiado(true) } catch { setErro('Não foi possível copiar. Selecione a chave acima e copie.') } }}>
            {copiado ? 'Chave copiada' : 'Copiar Pix'}
          </button>
        </section>
      )}

      {!sugestoes && (
        <div className="presentes__identificacao">
          <label htmlFor="seu-nome">Seu nome (os noivos veem quem reservou)</label>
          <input id="seu-nome" value={nome} maxLength={80} placeholder="Digite seu nome antes de reservar" onChange={(e) => setNome(e.target.value)} />
        </div>
      )}
      {erro && <p role="alert" className="aviso aviso--erro">{erro}</p>}
      {aviso && <p role="status" className="aviso aviso--sucesso">{aviso}</p>}

      {presentes === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      <ul className="presentes__lista">
        {(presentes ?? []).map((p) => (
          <CartaoPresente
            key={p.id}
            presente={p}
            reservar={sugestoes ? null : <button type="button" disabled={ocupado} onClick={() => reservarPresente(p)}>Reservar</button>}
          />
        ))}
      </ul>

      {!sugestoes && (
        <section aria-label="Suas reservas" className="presentes__reservas">
          <p className="eyebrow">Histórico da família</p>
          <h2>Suas reservas</h2>
          {reservas.length === 0 ? <p className="convidados__resumo">Nenhuma reserva ainda.</p> : (
            <ul className="presentes__reservas-lista">
              {reservas.map((r) => (
                <li key={r.id}>{titulo(r.presenteId)} · reservado por {r.nomeConvidado}{r.pago ? ' · pago' : ''}</li>
              ))}
            </ul>
          )}
          <p className="presentes__nota">Para desfazer uma reserva, fale com os noivos.</p>
        </section>
      )}
    </main>
  )
}

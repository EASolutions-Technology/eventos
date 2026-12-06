import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ouvirConfigPublica } from '../../data/convidado'
import { ouvirPresentes, ouvirReservasDaFamilia, reservar, type PresenteComVagas, type ReservaLida } from '../../data/presentes'
import { FalhaSalvar } from '../../domain/erros'
import { normalizarNome } from '../../domain/nome'
import { linkSeguro, vagasLivres } from '../../domain/presentes'
import { tokenValido } from '../../domain/token'
import type { ConfigPublica } from '../../domain/tipos'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'
const real = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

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

  useEffect(() => (valido ? ouvirPresentes({ todos: false }, setPresentes, () => setErro('Não foi possível carregar os presentes.')) : undefined), [valido])
  useEffect(() => (valido ? ouvirReservasDaFamilia(token, setReservas, () => setReservas([])) : undefined), [token, valido])
  useEffect(() => (valido ? ouvirConfigPublica(setConfig, () => setConfig(null)) : undefined), [valido])

  if (!valido) {
    return <main className="inicio"><p role="alert" className="confirmacao__invalido">{MSG_INVALIDO}</p></main>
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

  return (
    <main className="inicio presentes">
      <p><Link to={`/c/${token}`}>← Voltar à confirmação</Link></p>
      <h1 className="presentes__titulo">Lista de presentes</h1>
      <p>Escolha um presente e reserve para os outros convidados saberem. O pagamento é feito direto, por Pix ou na loja; nada é cobrado aqui.</p>

      {config?.pixChave && (
        <section className="presentes__pix" aria-label="Pix">
          <p>Pix{config.pixNome ? ` de ${config.pixNome}` : ''}: <strong>{config.pixChave}</strong></p>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(config.pixChave!); setCopiado(true) } catch { setErro('Não foi possível copiar. Selecione a chave acima e copie.') } }}>
            {copiado ? 'Chave copiada' : 'Copiar Pix'}
          </button>
        </section>
      )}

      <label htmlFor="seu-nome">Seu nome (os noivos veem quem reservou)</label>
      <input id="seu-nome" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />
      {erro && <p role="alert">{erro}</p>}
      {aviso && <p role="status">{aviso}</p>}

      {presentes === null && !erro && <p role="status">Carregando…</p>}
      <ul className="presentes__lista">
        {(presentes ?? []).map((p) => {
          const livres = vagasLivres(p, p.ocupadas).length
          const link = linkSeguro(p.link)
          return (
            <li key={p.id} className="presentes__item">
              <h2>{p.titulo}</h2>
              <p className="convidados__resumo">
                {p.tipo === 'cota' && p.valorCota ? `Cota de ${real(p.valorCota)} · ` : ''}
                {livres === 0 ? 'Esgotado' : p.tipo === 'cota' ? `restam ${livres} de ${p.quantidade}` : 'disponível'}
              </p>
              <div className="convidados__acoes">
                {livres > 0 && (
                  <button type="button" disabled={ocupado} onClick={() => reservarPresente(p)}>Reservar</button>
                )}
                {link && <a className="botao presentes__loja" href={link} target="_blank" rel="noopener noreferrer">Ver na loja</a>}
              </div>
            </li>
          )
        })}
      </ul>

      <section aria-label="Suas reservas" className="presentes__reservas">
        <h2>Suas reservas</h2>
        {reservas.length === 0 ? <p>Nenhuma reserva ainda.</p> : (
          <ul>
            {reservas.map((r) => (
              <li key={r.id}>{titulo(r.presenteId)} · reservado por {r.nomeConvidado}{r.pago ? ' · pago' : ''}</li>
            ))}
          </ul>
        )}
        <p>Para desfazer uma reserva, fale com os noivos.</p>
      </section>
    </main>
  )
}

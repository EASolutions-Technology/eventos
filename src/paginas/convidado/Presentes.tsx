import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ouvirConfigPublica } from '../../data/convidado'
import { ouvirPresentes, ouvirReservasDaFamilia, reservar, type PresenteComVagas, type ReservaLida } from '../../data/presentes'
import { FalhaSalvar } from '../../domain/erros'
import { normalizarNome } from '../../domain/nome'
import { imagemSegura, linkSeguro, rotuloLoja, vagasLivres } from '../../domain/presentes'
import { tokenValido } from '../../domain/token'
import type { ConfigPublica } from '../../domain/tipos'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'
const real = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Foto do presente. Se não houver foto válida ou ela não carregar, mostra um bloco, nunca imagem quebrada. */
function Foto({ imagem }: { imagem?: string }) {
  const [falhou, setFalhou] = useState(false)
  const url = imagemSegura(imagem)
  if (!url || falhou) {
    return <div className="presentes__foto presentes__foto--vazia"><span>{url ? 'Foto indisponível' : 'Sem foto'}</span></div>
  }
  return (
    <div className="presentes__foto">
      <img src={url} alt="" loading="lazy" decoding="async" width={400} height={400} onError={() => setFalhou(true)} />
    </div>
  )
}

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

  return (
    <main className="inicio presentes">
      <nav className="convidado__topo" aria-label="Navegação do convite">
        <span className="convidado__marca">A &amp; T</span>
        <div className="convidado__links">
          <Link className="convidado__link" to={`/c/${token}`}>Convite</Link>
          <span className="convidado__link convidado__link--ativo" aria-current="page">Presentes</span>
          <Link className="convidado__link" to={`/c/${token}/ingresso`}>Ingresso</Link>
        </div>
      </nav>

      <header className="pagina__cabecalho">
        <p className="pagina__voltar"><Link to={`/c/${token}`}>← Voltar à confirmação</Link></p>
        <p className="eyebrow">Lista do casal</p>
        <h1 className="presentes__titulo">Lista de presentes</h1>
        <p className="pagina__subtitulo">Escolha um presente e reserve para os outros convidados saberem. O pagamento é feito direto, por Pix ou na loja; nada é cobrado aqui.</p>
      </header>

      {config?.pixChave && (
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

      <div className="presentes__identificacao">
        <label htmlFor="seu-nome">Seu nome (os noivos veem quem reservou)</label>
        <input id="seu-nome" value={nome} maxLength={80} placeholder="Digite seu nome antes de reservar" onChange={(e) => setNome(e.target.value)} />
      </div>
      {erro && <p role="alert" className="aviso aviso--erro">{erro}</p>}
      {aviso && <p role="status" className="aviso aviso--sucesso">{aviso}</p>}

      {presentes === null && !erro && <p role="status" className="estado-carregando">Carregando…</p>}
      <ul className="presentes__lista">
        {(presentes ?? []).map((p) => {
          const livres = vagasLivres(p, p.ocupadas).length
          const link = linkSeguro(p.link)
          return (
            <li key={p.id} className={`presentes__item${livres === 0 ? ' presentes__item--esgotado' : ''}`}>
              <Foto imagem={p.imagem} />
              <div className="presentes__item-cabecalho">
                <h2>{p.titulo}</h2>
                {p.tipo === 'cota' && p.valorCota ? (
                  <p className="presentes__valor">
                    Cota de {real(p.valorCota)}
                    {p.valor ? <span className="presentes__valor-total"> · valor total de referência {real(p.valor)}</span> : null}
                  </p>
                ) : p.valor ? (
                  <p className="presentes__valor">
                    {real(p.valor)}
                    {p.tipo === 'cota' && <span className="presentes__valor-total"> · valor total de referência</span>}
                  </p>
                ) : null}
                {(p.valor || p.valorCota) && (
                  <p className="presentes__nota">
                    Valor de referência{p.valorAtualizadoEm ? `, consultado em ${p.valorAtualizadoEm.toLocaleDateString('pt-BR')}` : ''}. Confira o preço atual na loja.
                  </p>
                )}
                <p className="convidados__resumo">
                  {livres === 0 ? 'Esgotado' : p.tipo === 'cota' ? `restam ${livres} de ${p.quantidade}` : 'disponível'}
                </p>
              </div>
              <div className="convidados__acoes">
                {livres > 0 && (
                  <button type="button" disabled={ocupado} onClick={() => reservarPresente(p)}>Reservar</button>
                )}
                {link && (
                  <a
                    className="botao botao--secundario presentes__loja"
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${rotuloLoja(link)}: ${p.titulo} (abre em nova aba)`}
                  >
                    {rotuloLoja(link)}
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>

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
    </main>
  )
}

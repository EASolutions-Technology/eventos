import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ouvirConfigPublica, ouvirConvidado, type EstadoFamilia } from '../../data/convidado'
import { codigoQR, confirmadosDe } from '../../domain/entrada'
import { ehCasamento, marcaDoEvento } from '../../domain/tipoEvento'
import { eventoDoToken, tokenValido } from '../../domain/token'
import type { ConfigPublica } from '../../domain/tipos'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'

export default function Ingresso() {
  const { token = '' } = useParams()
  const valido = tokenValido(token)
  const [familia, setFamilia] = useState<EstadoFamilia>({ estado: 'carregando' })
  const [qr, setQr] = useState<string | null>(null)
  const [config, setConfig] = useState<ConfigPublica | null>(null)

  useEffect(() => (valido ? ouvirConvidado(token, setFamilia) : undefined), [token, valido])
  useEffect(() => (valido ? ouvirConfigPublica(setConfig, () => setConfig(null), eventoDoToken(token)) : undefined), [valido, token])

  const ingressoId = familia.estado === 'ok' ? familia.ingressoId : undefined
  const confirmados = familia.estado === 'ok' ? familia.pessoas.filter((p) => confirmadosDe([p]) === 1) : []

  useEffect(() => {
    let vivo = true
    if (!ingressoId || confirmados.length === 0) {
      setQr(null)
      return
    }
    import('qrcode')
      .then(({ toDataURL }) => toDataURL(codigoQR(ingressoId), { errorCorrectionLevel: 'M', margin: 2, width: 280 }))
      .then((url) => vivo && setQr(url))
      .catch(() => vivo && setQr(null))
    return () => { vivo = false }
    // o QR só depende do ingresso e de haver alguém confirmado, não da lista de nomes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingressoId, confirmados.length > 0])

  if (!valido || familia.estado === 'invalido') {
    return (
      <main className="inicio inicio--estado">
        <p className="eyebrow">Convite indisponível</p>
        <p role="alert" className="confirmacao__invalido">{MSG_INVALIDO}</p>
      </main>
    )
  }

  const pendentes = familia.estado === 'ok' ? familia.pessoas.filter((p) => p.situacao === 'pendente').length : 0

  return (
    <main className="inicio ingresso">
      <nav className="convidado__topo" aria-label="Navegação do convite">
        <span className="convidado__marca">{marcaDoEvento(config)}</span>
        <div className="convidado__links">
          <Link className="convidado__link" to={`/c/${token}`}>Convite</Link>
          <Link className="convidado__link" to={`/c/${token}/presentes`}>Presentes</Link>
          <span className="convidado__link convidado__link--ativo" aria-current="page">Ingresso</span>
        </div>
      </nav>

      <header className="pagina__cabecalho">
        <p className="pagina__voltar"><Link to={`/c/${token}`}>← Voltar à confirmação</Link></p>
        <p className="eyebrow">Acesso à recepção</p>
        <h1 className="presentes__titulo">Ingresso</h1>
      </header>

      {familia.estado === 'carregando' && <p role="status" className="estado-carregando">Carregando…</p>}
      {familia.estado === 'ok' && (
        <article className="ingresso__bilhete">
          <div className="ingresso__bilhete-topo">
            <div>
              {config && (
                <p className="eyebrow">{ehCasamento(config.tipo) ? 'Alisson e Thais · 2028' : config.titulo ?? 'Ingresso'}</p>
              )}
              <h2>{familia.nome}</h2>
            </div>
            {confirmados.length > 0 && (
              <p className="ingresso__numero">{confirmados.length} {confirmados.length === 1 ? 'pessoa' : 'pessoas'}</p>
            )}
          </div>

          {confirmados.length > 0 ? (
            <div className="ingresso__bilhete-corpo">
              <div className="ingresso__qr-caixa">
                {qr ? <img className="ingresso__qr" src={qr} alt="QR Code do ingresso" width={280} height={280} /> : <p role="status">Gerando o QR Code…</p>}
              </div>
              <p className="ingresso__instrucao">Mostre este código na entrada da festa. Se alguém mudar a resposta, o número na portaria muda sozinho.</p>
              <div className="ingresso__confirmados">
                <p className="eyebrow">Confirmados neste ingresso</p>
                <ul className="ingresso__lista">{confirmados.map((p) => <li key={p.codigo}>{p.nome}</li>)}</ul>
              </div>
            </div>
          ) : (
            <div className="ingresso__vazio">
              <p>Confirme a presença para ver o ingresso. <Link to={`/c/${token}`}>Ir para a confirmação</Link></p>
            </div>
          )}
          {pendentes > 0 && <p className="convidados__aviso">{pendentes} {pendentes === 1 ? 'pessoa aguarda' : 'pessoas aguardam'} a aprovação dos noivos e não entra na conta ainda.</p>}
        </article>
      )}
    </main>
  )
}

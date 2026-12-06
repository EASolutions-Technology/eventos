import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ouvirConvidado, type EstadoFamilia } from '../../data/convidado'
import { codigoQR, confirmadosDe } from '../../domain/entrada'
import { tokenValido } from '../../domain/token'

const MSG_INVALIDO = 'Este link não é válido. Peça um novo aos noivos.'

export default function Ingresso() {
  const { token = '' } = useParams()
  const valido = tokenValido(token)
  const [familia, setFamilia] = useState<EstadoFamilia>({ estado: 'carregando' })
  const [qr, setQr] = useState<string | null>(null)

  useEffect(() => (valido ? ouvirConvidado(token, setFamilia) : undefined), [token, valido])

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
    return <main className="inicio"><p role="alert" className="confirmacao__invalido">{MSG_INVALIDO}</p></main>
  }

  const pendentes = familia.estado === 'ok' ? familia.pessoas.filter((p) => p.situacao === 'pendente').length : 0

  return (
    <main className="inicio ingresso">
      <p><Link to={`/c/${token}`}>← Voltar à confirmação</Link></p>
      <h1 className="presentes__titulo">Ingresso</h1>
      {familia.estado === 'carregando' && <p role="status">Carregando…</p>}
      {familia.estado === 'ok' && (
        <>
          <h2>{familia.nome}</h2>
          {confirmados.length > 0 ? (
            <>
              <p className="ingresso__numero">{confirmados.length} {confirmados.length === 1 ? 'pessoa' : 'pessoas'}</p>
              {qr ? <img className="ingresso__qr" src={qr} alt="QR Code do ingresso" width={280} height={280} /> : <p role="status">Gerando o QR Code…</p>}
              <p>Mostre este código na entrada da festa. Se alguém mudar a resposta, o número na portaria muda sozinho.</p>
              <ul>{confirmados.map((p) => <li key={p.codigo}>{p.nome}</li>)}</ul>
            </>
          ) : (
            <p>Confirme a presença para ver o ingresso. <Link to={`/c/${token}`}>Ir para a confirmação</Link></p>
          )}
          {pendentes > 0 && <p className="convidados__aviso">{pendentes} {pendentes === 1 ? 'pessoa aguarda' : 'pessoas aguardam'} a aprovação dos noivos e não entra na conta ainda.</p>}
        </>
      )}
    </main>
  )
}

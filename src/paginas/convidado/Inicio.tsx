import type { ReactNode } from 'react'
import { faltam } from '../../domain/contagem'
import { ehCasamento, rotuloDoTipo } from '../../domain/tipoEvento'
import type { ConfigPublica } from '../../domain/tipos'

const formatarData = (aaaammdd: string): string =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${aaaammdd}T00:00:00Z`))

const diaMes = (aaaammdd: string): { dia: string; mesAno: string } => {
  const dt = new Date(`${aaaammdd}T00:00:00Z`)
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit' }).format(dt)
  const mesAno = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'short', year: 'numeric' }).format(dt)
  return { dia, mesAno }
}

const formatarDataHora = (d: Date): string =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)

interface Props {
  config: ConfigPublica
  agora?: Date
  topo?: ReactNode
  children?: ReactNode
}

/** Convite de evento que não é casamento: sem cerimônias, datas de 2028 nem contagem para o casamento. */
function ConviteGenerico({ config, topo, children }: { config: ConfigPublica; topo?: ReactNode; children?: ReactNode }) {
  const titulo = config.titulo?.trim() || 'Seu convite'
  const quando = config.inicio ? formatarDataHora(config.inicio) : null
  return (
    <main className="inicio">
      {topo}
      <header className="inicio__abertura">
        <div className="inicio__abertura-conteudo">
          <div className="inicio__abertura-texto">
            <p className="eyebrow inicio__selo">{rotuloDoTipo(config.tipo)}</p>
            <h1 className="inicio__nome">{titulo}</h1>
            {config.mensagem && <p className="inicio__mensagem">{config.mensagem}</p>}
          </div>
          {config.fotoDataUrl && (
            <figure className="inicio__moldura">
              <img className="inicio__foto" src={config.fotoDataUrl} alt={titulo} />
            </figure>
          )}
        </div>
      </header>

      <div className="inicio__corpo">
        <section className="inicio__datas" aria-label="Local e horário">
          <article className="inicio__evento inicio__evento--destaque">
            <div className="inicio__evento-topo">
              <p className="eyebrow">Quando e onde</p>
            </div>
            <h2>Local e horário</h2>
            <p className="inicio__local">{config.festaLocal || 'Local a confirmar'}</p>
            {quando ? <p className="inicio__quando">{quando}</p> : <p className="inicio__quando">Horário a confirmar</p>}
            {config.festaEndereco && <p className="inicio__endereco">{config.festaEndereco}</p>}
          </article>
        </section>
        {children}
      </div>
    </main>
  )
}

export default function Inicio({ config, agora = new Date(), topo, children }: Props) {
  if (!ehCasamento(config.tipo)) {
    return <ConviteGenerico config={config} topo={topo}>{children}</ConviteGenerico>
  }
  const dataCivil = config.dataCivil || '2028-10-21'
  const igrejaData = config.igrejaData || '2028-10-28T11:00:00-03:00'
  const festaHora = config.festaHora || '12:00'
  const roteiro = config.roteiro ?? []

  const igrejaDia = igrejaData.slice(0, 10)
  const igrejaHora = igrejaData.slice(11, 16)
  const c = faltam({ data: igrejaDia, hora: igrejaHora }, agora)
  const civil = faltam({ data: dataCivil, hora: config.horaCivil }, agora)
  const dmCivil = diaMes(dataCivil)
  const dmIgreja = diaMes(igrejaDia)

  return (
    <main className="inicio">
      {topo}
      <header className="inicio__abertura">
        <div className="inicio__abertura-conteudo">
          <div className="inicio__abertura-texto">
            <p className="eyebrow inicio__selo">Outubro de 2028 · Convite de Casamento</p>
            <h1 className="inicio__nome">Alisson e Thais</h1>
            {config.mensagem && <p className="inicio__mensagem">{config.mensagem}</p>}
            <div className="inicio__contagem" aria-live="polite">
              {c.passou ? (
                <span className="inicio__legenda">Obrigado por celebrar com a gente.</span>
              ) : c.hoje ? (
                <span className="inicio__dias">Hoje</span>
              ) : (
                <>
                  <span className="inicio__dias">{c.dias}</span>
                  <span className="inicio__contagem-texto">
                    <span className="inicio__legenda">{c.dias === 1 ? 'dia para o casamento' : 'dias para o casamento'}</span>
                    <span className="inicio__contagem-data">{formatarData(igrejaDia)} · {igrejaHora}</span>
                  </span>
                </>
              )}
            </div>
          </div>
          {config.fotoDataUrl && (
            <figure className="inicio__moldura">
              <img className="inicio__foto" src={config.fotoDataUrl} alt="Alisson e Thais" />
            </figure>
          )}
        </div>
      </header>

      <div className="inicio__corpo">
        <section className="inicio__datas" aria-label="Programação e locais">
          <article className="inicio__evento">
            <div className="inicio__evento-topo">
              <p className="eyebrow">01 · Civil</p>
              <div className="inicio__data-selo" aria-hidden="true">
                <strong>{dmCivil.dia}</strong>
                <span>{dmCivil.mesAno}</span>
              </div>
            </div>
            <h2>Cerimônia civil</h2>
            <p className="inicio__quando">
              {formatarData(dataCivil)}
              {config.horaCivil ? `, ${config.horaCivil}` : ' (horário a definir)'}
            </p>
            {!civil.passou && (
              <p className="inicio__subcontagem">
                {civil.hoje ? 'É hoje!' : `${civil.dias} ${civil.dias === 1 ? 'dia' : 'dias'} para o civil`}
              </p>
            )}
          </article>
          <article className="inicio__evento inicio__evento--destaque">
            <div className="inicio__evento-topo">
              <p className="eyebrow">02 · Cerimônia</p>
              <div className="inicio__data-selo" aria-hidden="true">
                <strong>{dmIgreja.dia}</strong>
                <span>{dmIgreja.mesAno}</span>
              </div>
            </div>
            <h2>Igreja</h2>
            <p className="inicio__local">{config.igrejaNome ?? 'Igreja a confirmar'}</p>
            <p className="inicio__quando">
              {formatarData(igrejaDia)}, {igrejaHora}
            </p>
            {config.igrejaEndereco && <p className="inicio__endereco">{config.igrejaEndereco}</p>}
          </article>
          <article className="inicio__evento">
            <div className="inicio__evento-topo">
              <p className="eyebrow">03 · Recepção</p>
              <div className="inicio__data-selo" aria-hidden="true">
                <strong>{dmIgreja.dia}</strong>
                <span>{festaHora}</span>
              </div>
            </div>
            <h2>Festa</h2>
            <p className="inicio__local">{config.festaLocal ?? 'Local a confirmar'}</p>
            <p className="inicio__quando">{festaHora}</p>
            {config.festaEndereco && <p className="inicio__endereco">{config.festaEndereco}</p>}
          </article>
        </section>

        {roteiro.length > 0 && (
          <section className="inicio__roteiro">
            <p className="eyebrow">Linha do tempo</p>
            <h2>Roteiro do dia</h2>
            <ol>
              {roteiro.map((item, i) => (
                <li key={i}>
                  <time>{item.hora}</time>
                  <span>{item.texto}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {children}
      </div>
    </main>
  )
}

import type { ReactNode } from 'react'
import { faltam } from '../../domain/contagem'
import type { ConfigPublica } from '../../domain/tipos'

const formatarData = (aaaammdd: string): string =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${aaaammdd}T00:00:00Z`))

interface Props {
  config: ConfigPublica
  agora?: Date
  topo?: ReactNode
  children?: ReactNode
}

export default function Inicio({ config, agora = new Date(), topo, children }: Props) {
  const igrejaDia = config.igrejaData.slice(0, 10)
  const igrejaHora = config.igrejaData.slice(11, 16)
  const c = faltam({ data: igrejaDia, hora: igrejaHora }, agora)
  const civil = faltam({ data: config.dataCivil, hora: config.horaCivil }, agora)

  return (
    <main className="inicio">
      {topo}
      <header className="inicio__abertura">
        <p className="eyebrow inicio__selo">Outubro de 2028 · Convite</p>
        <h1 className="inicio__nome">Alisson e Thais</h1>
        {config.mensagem && <p className="inicio__mensagem">{config.mensagem}</p>}
        {config.fotoDataUrl && (
          <figure className="inicio__moldura">
            <img className="inicio__foto" src={config.fotoDataUrl} alt="Alisson e Thais" />
          </figure>
        )}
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
      </header>

      <section className="inicio__datas" aria-label="Programação e locais">
        <article className="inicio__evento">
          <p className="eyebrow">01 · Civil</p>
          <h2>Cerimônia civil</h2>
          <p className="inicio__quando">
            {formatarData(config.dataCivil)}
            {config.horaCivil ? `, ${config.horaCivil}` : ' (horário a definir)'}
          </p>
          {!civil.passou && (
            <p className="inicio__subcontagem">
              {civil.hoje ? 'É hoje!' : `${civil.dias} ${civil.dias === 1 ? 'dia' : 'dias'} para o civil`}
            </p>
          )}
        </article>
        <article className="inicio__evento">
          <p className="eyebrow">02 · Cerimônia</p>
          <h2>Igreja</h2>
          <p className="inicio__local">{config.igrejaNome ?? 'Igreja a confirmar'}</p>
          <p className="inicio__quando">
            {formatarData(igrejaDia)}, {igrejaHora}
          </p>
          {config.igrejaEndereco && <p className="inicio__endereco">{config.igrejaEndereco}</p>}
        </article>
        <article className="inicio__evento">
          <p className="eyebrow">03 · Recepção</p>
          <h2>Festa</h2>
          <p className="inicio__local">{config.festaLocal ?? 'Local a confirmar'}</p>
          <p className="inicio__quando">{config.festaHora}</p>
          {config.festaEndereco && <p className="inicio__endereco">{config.festaEndereco}</p>}
        </article>
      </section>

      {config.roteiro.length > 0 && (
        <section className="inicio__roteiro">
          <p className="eyebrow">Linha do tempo</p>
          <h2>Roteiro do dia</h2>
          <ol>
            {config.roteiro.map((item, i) => (
              <li key={i}>
                <time>{item.hora}</time>
                <span>{item.texto}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {children}
    </main>
  )
}

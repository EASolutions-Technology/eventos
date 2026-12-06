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
  children?: ReactNode
}

export default function Inicio({ config, agora = new Date(), children }: Props) {
  const igrejaDia = config.igrejaData.slice(0, 10)
  const igrejaHora = config.igrejaData.slice(11, 16)
  const c = faltam({ data: igrejaDia, hora: igrejaHora }, agora)
  const civil = faltam({ data: config.dataCivil, hora: config.horaCivil }, agora)

  return (
    <main className="inicio">
      <header className="inicio__abertura">
        {config.fotoDataUrl && <img className="inicio__foto" src={config.fotoDataUrl} alt="Alisson e Thais" />}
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
              <span className="inicio__legenda">{c.dias === 1 ? 'dia para o casamento' : 'dias para o casamento'}</span>
            </>
          )}
        </div>
      </header>

      <section className="inicio__datas">
        <div>
          <h2>Cerimônia civil</h2>
          <p className="inicio__quando">
            {formatarData(config.dataCivil)}
            {config.horaCivil ? `, ${config.horaCivil}` : ' (horário a definir)'}
          </p>
          {!civil.passou && (
            <p className="inicio__quando">
              {civil.hoje ? 'É hoje!' : `${civil.dias} ${civil.dias === 1 ? 'dia' : 'dias'} para o civil`}
            </p>
          )}
        </div>
        <div>
          <h2>Igreja</h2>
          <p>{config.igrejaNome ?? 'Igreja a confirmar'}</p>
          <p className="inicio__quando">
            {formatarData(igrejaDia)}, {igrejaHora}
          </p>
          {config.igrejaEndereco && <p>{config.igrejaEndereco}</p>}
        </div>
        <div>
          <h2>Festa</h2>
          <p>{config.festaLocal ?? 'Local a confirmar'}</p>
          <p className="inicio__quando">{config.festaHora}</p>
          {config.festaEndereco && <p>{config.festaEndereco}</p>}
        </div>
      </section>

      {config.roteiro.length > 0 && (
        <section className="inicio__roteiro">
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

import { useId, useState, type ReactNode } from 'react'

interface Props {
  rotulo: string
  /** Quantos filtros estão aplicados: aparece no botão para não esconder que a lista está filtrada. */
  ativos: number
  className?: string
  children: ReactNode
}

/** Bloco de filtros que começa recolhido e abre pelo botão "Filtros". */
export default function Filtros({ rotulo, ativos, className = 'painel__filtros', children }: Props) {
  const [aberto, setAberto] = useState(false)
  const id = useId()
  return (
    <section className={`${className} filtros${aberto ? ' filtros--aberto' : ''}`} aria-label={rotulo}>
      <button type="button" className="filtros__alternar" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        <span>Filtros</span>
        {ativos > 0 && <span className="filtros__ativos">{ativos === 1 ? '1 ativo' : `${ativos} ativos`}</span>}
        <span className="filtros__seta" aria-hidden="true" />
      </button>
      {aberto && (
        <div id={id} className="filtros__conteudo">
          {children}
        </div>
      )}
    </section>
  )
}

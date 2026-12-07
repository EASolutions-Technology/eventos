import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface PedidoConfirmacao {
  titulo: string
  mensagem: string
  confirmar?: string
  cancelar?: string
  perigo?: boolean
}

interface Props extends PedidoConfirmacao {
  aoConfirmar: () => void
  aoCancelar: () => void
}

export function ConfirmarAcao({
  titulo,
  mensagem,
  confirmar = 'Confirmar',
  cancelar = 'Cancelar',
  perigo = false,
  aoConfirmar,
  aoCancelar,
}: Props) {
  const idTitulo = useId()
  const idDescricao = useId()
  const refCancelar = useRef<HTMLButtonElement>(null)
  const refConfirmar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(perigo ? refCancelar.current : refConfirmar.current)?.focus()

    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        aoCancelar()
      }
    }

    window.addEventListener('keydown', aoTeclar)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      document.body.style.overflow = overflowAnterior
      anterior?.focus()
    }
  }, [aoCancelar, perigo])

  const paragrafos = mensagem.split(/\n+/).filter(Boolean)

  return createPortal(
    <div
      className="modal-confirmacao__fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoCancelar()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idDescricao}
        className={`modal-confirmacao${perigo ? ' modal-confirmacao--perigo' : ''}`}
      >
        <p className={`eyebrow modal-confirmacao__eyebrow${perigo ? ' modal-confirmacao__eyebrow--perigo' : ''}`}>
          {perigo ? 'Confirmação necessária' : 'Confirmar ação'}
        </p>
        <h2 id={idTitulo} className="modal-confirmacao__titulo">{titulo}</h2>
        <div id={idDescricao} className="modal-confirmacao__mensagem">
          {paragrafos.map((texto) => <p key={texto}>{texto}</p>)}
        </div>
        <div className="modal-confirmacao__acoes">
          <button
            ref={refCancelar}
            type="button"
            className="botao--secundario"
            onClick={aoCancelar}
          >
            {cancelar}
          </button>
          <button
            ref={refConfirmar}
            type="button"
            className={perigo ? 'botao--perigo-solido' : undefined}
            onClick={aoConfirmar}
          >
            {confirmar}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function usarConfirmacao() {
  const [pedido, setPedido] = useState<PedidoConfirmacao | null>(null)
  const resolverRef = useRef<((ok: boolean) => void) | null>(null)

  const fechar = useCallback((ok: boolean) => {
    const resolver = resolverRef.current
    resolverRef.current = null
    setPedido(null)
    resolver?.(ok)
  }, [])

  const pedir = useCallback((novo: PedidoConfirmacao) => {
    if (resolverRef.current) resolverRef.current(false)
    setPedido(novo)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  useEffect(() => () => {
    resolverRef.current?.(false)
    resolverRef.current = null
  }, [])

  const dialogo = pedido ? (
    <ConfirmarAcao
      {...pedido}
      aoConfirmar={() => fechar(true)}
      aoCancelar={() => fechar(false)}
    />
  ) : null

  return { pedir, dialogo }
}

import { useSyncExternalStore } from 'react'

type PedidoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let pedido: PedidoInstalacao | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

/** Chamar antes do React montar: o Chrome dispara o pedido de instalação logo no carregamento. */
export function capturarPedidoInstalacao(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pedido = e as PedidoInstalacao
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    pedido = null
    avisar()
  })
}

/** Aberto como app instalado (Android, desktop ou tela de início do iPhone). */
export function abertoComoApp(): boolean {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  } catch {
    return false
  }
}

export const ehIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/**
 * Como oferecer a instalação neste aparelho.
 * 'manual': o navegador não ofereceu o botão (ainda não, já instalado pelo navegador ou sem suporte); resta o menu do navegador.
 */
export type Instalacao =
  | { modo: 'instalado' }
  | { modo: 'botao'; instalar: () => Promise<void> }
  | { modo: 'ios' }
  | { modo: 'manual' }

async function instalar() {
  const p = pedido
  if (!p) return
  await p.prompt()
  await p.userChoice.catch(() => undefined)
  pedido = null
  avisar()
}

const assinar = (o: () => void) => {
  ouvintes.add(o)
  return () => ouvintes.delete(o)
}

export function usarInstalacao(): Instalacao {
  const temPedido = useSyncExternalStore(assinar, () => pedido !== null, () => false)
  if (abertoComoApp()) return { modo: 'instalado' }
  if (temPedido) return { modo: 'botao', instalar }
  return ehIOS() ? { modo: 'ios' } : { modo: 'manual' }
}

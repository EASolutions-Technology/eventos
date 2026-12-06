import { resumir } from './resumo'
import type { Pessoa } from './tipos'

export type EstadoIngresso = 'liberado' | 'usado' | 'ninguem'

/** Quantas pessoas da família contam como confirmadas (aprovadas, confirmadas, não removidas). */
export const confirmadosDe = (pessoas: Pessoa[]): number => resumir(pessoas).confirmados

/**
 * Situação do ingresso na portaria.
 * `usado` vale também quando entraram mais do que o confirmado (a resposta mudou depois).
 */
export function avaliar(confirmados: number, entraram: number): { estado: EstadoIngresso; restam: number } {
  const restam = Math.max(0, confirmados - entraram)
  if (restam > 0) return { estado: 'liberado', restam }
  return { estado: entraram > 0 ? 'usado' : 'ninguem', restam: 0 }
}

/** O QR leva só um código: AT1:<ingressoId>. Nenhum dado pessoal. */
export const codigoQR = (ingressoId: string): string => `AT1:${ingressoId}`

export function lerQR(texto: string): string | null {
  const m = /^AT1:([0-9A-Za-z]{32})$/.exec(texto.trim())
  return m ? m[1] : null
}

import type { Presente } from './tipos'

export const QUANTIDADE_MAX = 100

/** Números das vagas livres (0 até quantidade-1). Item sempre tem 1 vaga. */
export function vagasLivres(presente: Pick<Presente, 'tipo' | 'quantidade'>, ocupadas: number[]): number[] {
  const total = presente.tipo === 'item' ? 1 : presente.quantidade
  const usadas = new Set(ocupadas)
  return Array.from({ length: total }, (_, n) => n).filter((n) => !usadas.has(n))
}

/** Só aceita links https://. Devolve undefined para qualquer outra coisa (javascript:, http:, vazio). */
export function linkSeguro(link: string | undefined): string | undefined {
  if (!link) return undefined
  const t = link.trim()
  if (t.length > 500 || !/^https:\/\/\S+$/.test(t)) return undefined
  try {
    return new URL(t).protocol === 'https:' ? t : undefined
  } catch {
    return undefined
  }
}

export interface DadosPresente {
  titulo: string
  tipo: 'item' | 'cota'
  quantidade: number
  valorCota?: number
  link?: string
}

export function validarPresente(d: DadosPresente): string[] {
  const erros: string[] = []
  if (!d.titulo.trim() || d.titulo.trim().length > 120) erros.push('Informe o nome do presente (até 120 caracteres).')
  if (!Number.isInteger(d.quantidade) || d.quantidade < 1 || d.quantidade > QUANTIDADE_MAX) erros.push(`A quantidade deve ser de 1 a ${QUANTIDADE_MAX}.`)
  if (d.tipo === 'item' && d.quantidade !== 1) erros.push('Um item tem quantidade 1. Para várias unidades, use cotas.')
  if (d.tipo === 'cota' && d.valorCota !== undefined && !(d.valorCota > 0)) erros.push('O valor da cota deve ser maior que zero.')
  if (d.link && !linkSeguro(d.link)) erros.push('O link da loja deve começar com https://')
  return erros
}

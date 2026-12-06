export const IDADE_MAX = 17

/** 0 quer dizer "menos de 1 ano". */
export function formatarIdade(n: number): string {
  return n === 0 ? 'menos de 1 ano' : n === 1 ? '1 ano' : `${n} anos`
}

export const idadeValida = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= IDADE_MAX

/**
 * Lê uma idade escrita na planilha: 5, "5", "5 anos", "1 ano", "6 meses" (vira 0).
 * Vazio dá undefined; qualquer outra coisa, ou fora de 0 a 17, dá 'invalida'.
 */
export function interpretarIdade(v: string | number | null | undefined): number | 'invalida' | undefined {
  if (v === null || v === undefined) return undefined
  if (typeof v === 'number') return idadeValida(v) ? v : 'invalida'
  const t = v.trim().toLowerCase()
  if (t === '') return undefined
  let m = /^(\d+)(?:\s*anos?)?$/.exec(t)
  if (m) return idadeValida(Number(m[1])) ? Number(m[1]) : 'invalida'
  m = /^(\d+)\s*m(?:e|ê)s(?:es)?$/.exec(t)
  if (m) return Number(m[1]) < 12 ? 0 : 'invalida'
  return 'invalida'
}

import type { Pessoa } from './tipos'

export interface Resumo {
  confirmados: number
  naoVao: number
  semResposta: number
  adultos: number
  criancas: number
  pendentes: number
  /** Crianças confirmadas sem idade informada (o buffet precisa dela). */
  criancasSemIdade: number
}

/**
 * Totais de um grupo de pessoas.
 * Removidas e recusadas não contam em nada. Pendentes contam só em `pendentes`, qualquer que seja
 * a resposta (quem pede inclusão já vem "confirmado", e isso não pode inflar o total).
 * `adultos + criancas === confirmados`.
 */
export function resumir(pessoas: Pessoa[]): Resumo {
  const r: Resumo = { confirmados: 0, naoVao: 0, semResposta: 0, adultos: 0, criancas: 0, pendentes: 0, criancasSemIdade: 0 }
  for (const p of pessoas) {
    if (p.removida || p.situacao === 'recusada') continue
    if (p.situacao === 'pendente') {
      r.pendentes++
      continue
    }
    if (p.presenca === 'confirmado') {
      r.confirmados++
      if (p.tipo === 'crianca') {
        r.criancas++
        if (p.idade === undefined) r.criancasSemIdade++
      } else r.adultos++
    } else if (p.presenca === 'nao') r.naoVao++
    else r.semResposta++
  }
  return r
}

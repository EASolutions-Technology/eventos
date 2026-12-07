import { bloqueioDeMudanca, type Administrador, type PapelAcesso } from './acessos'

/** Uma pessoa e o papel dela em cada evento que o usuário administra (ausente = sem acesso). */
export interface PessoaNosEventos {
  email: string
  papeis: Record<string, PapelAcesso>
}

/** Junta, por pessoa, os acessos de cada evento: uma linha por e-mail, ordenada. */
export function montarPessoas(porEvento: Record<string, Administrador[]>): PessoaNosEventos[] {
  const mapa = new Map<string, PessoaNosEventos>()
  for (const [evento, lista] of Object.entries(porEvento)) {
    for (const a of lista) {
      const p = mapa.get(a.email) ?? { email: a.email, papeis: {} }
      p.papeis[evento] = a.papel
      mapa.set(a.email, p)
    }
  }
  return [...mapa.values()].sort((x, y) => x.email.localeCompare(y.email, 'pt-BR'))
}

/**
 * Mudança do papel de uma pessoa em um evento (null = sem acesso).
 * Usa a regra do evento: não tira nem rebaixa o último noivo. Devolve o erro, ou null se pode gravar.
 */
export function bloqueioDaCelula(lista: Administrador[], email: string, novo: PapelAcesso | null): string | null {
  return bloqueioDeMudanca(lista, email, novo ?? 'retirar')
}

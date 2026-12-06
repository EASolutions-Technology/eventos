import { useEffect, useState } from 'react'
import { EVENTO_PADRAO, eventoDoToken, ID_EVENTO } from '../domain/token'

/**
 * Evento que o painel e a portaria estão gerenciando. Fica guardado no navegador.
 * Os convidados não usam isto: o evento vem do próprio token (veja eventoDoToken).
 */
const CHAVE = 'casamento.eventoAtual'
const ouvintes = new Set<() => void>()

const guardado = (): string | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(CHAVE) : null
  } catch {
    return null
  }
}

let atual: string | null = guardado()

export function eventoAtual(): string {
  return atual ?? EVENTO_PADRAO
}

export function definirEventoAtual(id: string): void {
  if (!ID_EVENTO.test(id)) throw new Error('Identificador de evento inválido.')
  atual = id
  try {
    localStorage.setItem(CHAVE, id)
  } catch {
    /* sem armazenamento: vale só nesta aba */
  }
  ouvintes.forEach((f) => f())
}

/** Hook: re-renderiza quando o painel troca de evento. */
export function usarEventoAtual(): string {
  const [id, setId] = useState(eventoAtual)
  useEffect(() => {
    const trocou = () => setId(eventoAtual())
    ouvintes.add(trocou)
    return () => {
      ouvintes.delete(trocou)
    }
  }, [])
  return id
}

/** Caminho de um documento ou coleção dentro do evento atual, ex.: "familias/abc". */
export const caminhoAtual = (rel: string): string => `eventos/${eventoAtual()}/${rel}`

/** Caminho dentro do evento de um token (convidado). */
export const caminhoDoToken = (token: string, rel: string): string => `eventos/${eventoDoToken(token)}/${rel}`

/** Documento do evento (a configuração fica nele). */
export const caminhoEvento = (evento: string): string => `eventos/${evento}`

/** Caminho dentro de um evento específico (ex.: criar outro evento). */
export const caminhoDoEvento = (evento: string, rel: string): string => `eventos/${evento}/${rel}`

/** Caminho real de uma operação do domínio (que vem relativa ao evento; "config/publico" é o próprio evento). */
export const caminhoOperacao = (evento: string, rel: string): string =>
  rel === 'config/publico' ? caminhoEvento(evento) : caminhoDoEvento(evento, rel)

/** Pessoas, reservas e vagas guardam o evento: as consultas de grupo filtram por ele. */
export function dadosDaOperacao(evento: string, rel: string, dados: Record<string, unknown>): Record<string, unknown> {
  return /(^|\/)(pessoas|reservas)\/|vagas\//.test(rel) ? { ...dados, eventoId: evento } : dados
}

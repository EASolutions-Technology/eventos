import type { DadosEventoNovo, EventoResumo, TipoEvento } from './eventos'

export type { DadosEventoNovo, EventoResumo, TipoEvento }
export { TIPOS_EVENTO } from './eventos'

// Demonstração: um evento em memória, o do casamento.
let eventos: Record<string, Record<string, unknown>> = {
  casamento: { titulo: 'Casamento Alisson e Thais', tipo: 'casamento' },
}

export const listarMeusEventos = async (): Promise<EventoResumo[]> =>
  Object.entries(eventos).map(([id, d]) => ({ id, titulo: String(d.titulo), tipo: d.tipo as TipoEvento, papel: 'noivo' as const }))

export const evento = async (id: string): Promise<Record<string, unknown> | null> => eventos[id] ?? null

export const criarEvento = async (_email: string, d: DadosEventoNovo): Promise<void> => {
  eventos = { ...eventos, [d.id]: { titulo: d.titulo, tipo: d.tipo } }
}

export const salvarCabecalhoEvento = async (id: string, d: Omit<DadosEventoNovo, 'id'>): Promise<void> => {
  eventos = { ...eventos, [id]: { ...eventos[id], titulo: d.titulo, tipo: d.tipo } }
}

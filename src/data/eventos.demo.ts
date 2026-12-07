import type { Administrador, PapelAcesso } from '../domain/acessos'
import { normalizarEmail } from '../domain/acessos'
import type { DadosEventoNovo, EventoResumo, TipoEvento } from './eventos'

export type { DadosEventoNovo, EventoResumo, TipoEvento }
export { TIPOS_EVENTO } from './eventos'

// Demonstração: um evento em memória, o do casamento.
let eventos: Record<string, Record<string, unknown>> = {
  casamento: { titulo: 'Casamento Alisson e Thais', tipo: 'casamento' },
}
let administradores: Record<string, Administrador[]> = {
  casamento: [
    { email: 'noivo@exemplo.com', papel: 'noivo' },
    { email: 'portaria@exemplo.com', papel: 'portaria' },
  ],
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

export const listarAdministradores = async (id: string): Promise<Administrador[]> => [...(administradores[id] ?? [])]

export const definirAdministrador = async (id: string, email: string, papel: PapelAcesso): Promise<void> => {
  const e = normalizarEmail(email)
  const lista = (administradores[id] ?? []).filter((a) => a.email !== e)
  administradores = { ...administradores, [id]: [...lista, { email: e, papel }] }
}

export const retirarAdministrador = async (id: string, email: string): Promise<void> => {
  const e = normalizarEmail(email)
  administradores = { ...administradores, [id]: (administradores[id] ?? []).filter((a) => a.email !== e) }
}

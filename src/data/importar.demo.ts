// Demonstração: lê uma família de exemplo para o painel de cadastro (ver cadastro.demo.ts).
import type { EstadoAtual } from '../domain/importacao'

export const carregarEstado = async (): Promise<EstadoAtual> => ({ familias: [], privado: {}, ingressos: {}, config: null })

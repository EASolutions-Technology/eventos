// Demonstração: a importação mostra a prévia, mas não grava em lugar nenhum.
import type { EstadoAtual, PlanoImportacao } from '../domain/importacao'

export const carregarEstado = async (): Promise<EstadoAtual> => ({ familias: [], privado: {}, ingressos: {}, config: null })
export const aplicarImportacao = async (_plano: PlanoImportacao): Promise<void> => {
  await new Promise((r) => setTimeout(r, 400))
}

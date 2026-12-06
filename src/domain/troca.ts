import type { Operacao } from './importacao'

export interface DocComId {
  id: string
  dados: Record<string, unknown>
}

interface Entrada {
  antiga: { token: string; codigo: string; nome: string; ingressoId: string }
  pessoas: DocComId[]
  reservas: DocComId[]
  novoToken: string
  temIngresso: boolean
  temPrivado: boolean
}

/**
 * Troca do link de uma família.
 * `copias`: cria a família nova (inativa) e copia pessoas e reservas, em lotes.
 * `troca`: lote final e atômico; só aqui a nova fica ativa e a antiga deixa de valer,
 * então nunca existem duas famílias ativas com o mesmo código.
 */
export function planejarTroca(e: Entrada): { copias: Operacao[]; troca: Operacao[] } {
  const { antiga, novoToken } = e
  const copias: Operacao[] = [
    {
      caminho: `familias/${novoToken}`,
      dados: { codigo: antiga.codigo, nome: antiga.nome, ingressoId: antiga.ingressoId, ativa: false },
    },
    ...e.pessoas.map((p) => ({ caminho: `familias/${novoToken}/pessoas/${p.id}`, dados: p.dados })),
    ...e.reservas.map((r) => ({ caminho: `familias/${novoToken}/reservas/${r.id}`, dados: r.dados })),
  ]
  const troca: Operacao[] = [
    { caminho: `familias/${novoToken}`, dados: { ativa: true } },
    { caminho: `familias/${antiga.token}`, dados: { ativa: false, substituidaPor: novoToken } },
  ]
  if (e.temIngresso) troca.push({ caminho: `ingressos/${antiga.ingressoId}`, dados: { token: novoToken } })
  if (e.temPrivado) troca.push({ caminho: `privado/${antiga.codigo}`, dados: { token: novoToken } })
  return { copias, troca }
}

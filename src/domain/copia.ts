import { planejarNovaFamilia, type CodigosUsados, type FamiliaEditavel } from './cadastro'
import type { Operacao } from './importacao'

/** Nome para comparar famílias: sem espaços sobrando, sem acento e sem diferença de maiúsculas. */
export const chaveNome = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')

export interface GrupoCopia {
  nome: string
  ops: Operacao[]
}

export interface PlanoCopia {
  /** Uma família por grupo: cada grupo é gravado num lote só. */
  grupos: GrupoCopia[]
  /** Nomes das famílias que já existem no destino e não foram copiadas de novo. */
  puladas: string[]
}

/**
 * Planeja a cópia da lista de convidados para outro evento.
 * Família que já existe no destino (pelo nome) é pulada, então repetir a cópia depois de uma falha é seguro.
 * Famílias copiadas ganham tokens e códigos novos, como um cadastro comum; respostas não são copiadas.
 */
export function planejarCopia(
  origem: FamiliaEditavel[],
  nomesNoDestino: string[],
  usados: CodigosUsados,
  gerarToken: () => string,
): PlanoCopia {
  const existentes = new Set(nomesNoDestino.map(chaveNome))
  const codigos: CodigosUsados = { familias: [...usados.familias], pessoas: [...usados.pessoas] }
  const plano: PlanoCopia = { grupos: [], puladas: [] }

  for (const fam of origem) {
    if (existentes.has(chaveNome(fam.nome))) {
      plano.puladas.push(fam.nome)
      continue
    }
    const ops = planejarNovaFamilia(fam, codigos, gerarToken)
    // os códigos que acabaram de ser gerados contam para as próximas famílias
    for (const op of ops) {
      if (op.caminho.startsWith('familias/') && !op.caminho.includes('/pessoas/')) {
        codigos.familias.push(String(op.dados.codigo))
      } else if (op.caminho.includes('/pessoas/')) {
        codigos.pessoas.push(op.caminho.split('/').pop()!)
      }
    }
    plano.grupos.push({ nome: fam.nome, ops })
  }
  return plano
}

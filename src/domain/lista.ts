import { semAcento } from './links'
import type { Pessoa } from './tipos'

type FamiliaBase = { token: string; codigo: string; nome: string; ativa: boolean }
type PessoaComToken = Pessoa & { token: string }
type PrivadoBase = { token: string; telefone?: string; convidadoDe?: string; mesa?: string }

export interface ItemLista {
  token: string
  codigo: string
  nome: string
  pessoas: PessoaComToken[]
  /** Recusadas (não removidas): o noivo pode reaprovar. */
  recusadas: PessoaComToken[]
  resumo: { confirmado: number; nao: number; aguardando: number; pendentes: number }
  telefone?: string
  convidadoDe?: string
  mesa?: string
  privadoDesatualizado: boolean
}

const colador = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/** Junta famílias ativas, suas pessoas e os metadados privados (telefone, grupo e mesa). Famílias inativas são ignoradas. */
export function montarLista(
  familias: FamiliaBase[],
  pessoas: PessoaComToken[],
  privado: Record<string, PrivadoBase>,
): ItemLista[] {
  const itens = familias
    .filter((f) => f.ativa)
    .map((f): ItemLista => {
      const visiveis = pessoas
        .filter((p) => p.token === f.token && !p.removida && p.situacao !== 'recusada')
        .sort((a, b) => a.codigo.localeCompare(b.codigo))
      const recusadas = pessoas
        .filter((p) => p.token === f.token && !p.removida && p.situacao === 'recusada')
        .sort((a, b) => a.codigo.localeCompare(b.codigo))
      const resumo = { confirmado: 0, nao: 0, aguardando: 0, pendentes: 0 }
      for (const p of visiveis) {
        if (p.situacao === 'pendente') resumo.pendentes++
        else resumo[p.presenca]++
      }
      const priv = privado[f.codigo]
      return {
        token: f.token,
        codigo: f.codigo,
        nome: f.nome,
        pessoas: visiveis,
        recusadas,
        resumo,
        telefone: priv?.telefone,
        convidadoDe: priv?.convidadoDe,
        mesa: priv?.mesa,
        privadoDesatualizado: !!priv && priv.token !== f.token,
      }
    })
  return itens.sort((a, b) => colador.compare(a.nome, b.nome) || a.codigo.localeCompare(b.codigo))
}

export function filtrarLista(itens: ItemLista[], busca: string): ItemLista[] {
  const q = semAcento(busca.trim())
  if (!q) return itens
  return itens.filter((i) =>
    [
      i.nome,
      i.codigo,
      i.convidadoDe ?? '',
      i.mesa ?? '',
      ...i.pessoas.flatMap((p) => [p.nome, p.codigo]),
    ].some((t) => semAcento(t).includes(q)),
  )
}

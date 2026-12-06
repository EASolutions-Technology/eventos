import { avaliar, confirmadosDe, type EstadoIngresso } from './entrada'
import { semAcento } from './links'
import type { Pessoa } from './tipos'

type FamiliaBase = { token: string; codigo: string; nome: string; ingressoId: string; ativa: boolean }
type PessoaComToken = Pessoa & { token: string }
type IngressoBase = { token: string; nomeFamilia: string; mesa?: string; entraram?: number }

export interface ItemPortaria {
  ingressoId: string
  token: string
  nome: string
  mesa?: string
  entraram: number
  confirmados: number
  nomesConfirmados: string[]
  avaliacao: { estado: EstadoIngresso; restam: number }
  /** A família existe mas o documento do ingresso ainda não foi gravado (chamar os noivos). */
  semIngresso: boolean
}

const colador = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/** Junta famílias ativas, pessoas e ingressos. A contagem é sempre a ao vivo, nunca a do momento do QR. */
export function montarPortaria(familias: FamiliaBase[], pessoas: PessoaComToken[], ingressos: Record<string, IngressoBase>): ItemPortaria[] {
  return familias
    .filter((f) => f.ativa)
    .map((f): ItemPortaria => {
      const dela = pessoas.filter((p) => p.token === f.token).sort((a, b) => a.codigo.localeCompare(b.codigo))
      const confirmadas = dela.filter((p) => confirmadosDe([p]) === 1)
      const ing = ingressos[f.ingressoId]
      const entraram = ing?.entraram ?? 0
      return {
        ingressoId: f.ingressoId,
        token: f.token,
        nome: f.nome,
        mesa: ing?.mesa,
        entraram,
        confirmados: confirmadas.length,
        nomesConfirmados: confirmadas.map((p) => p.nome),
        avaliacao: avaliar(confirmadas.length, entraram),
        semIngresso: !ing,
      }
    })
    .sort((a, b) => colador.compare(a.nome, b.nome))
}

export function buscarPortaria(itens: ItemPortaria[], busca: string): ItemPortaria[] {
  const q = semAcento(busca.trim())
  if (!q) return itens
  return itens.filter((i) => [i.nome, ...i.nomesConfirmados].some((t) => semAcento(t).includes(q)))
}

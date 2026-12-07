import { collection, doc, getDoc, getDocs, writeBatch, type Firestore } from 'firebase/firestore'
import { db } from './firebase'
import { dadosDaOperacao, eventoAtual } from './escopo'
import type { CodigosUsados, FamiliaEditavel } from '../domain/cadastro'
import { planejarCopia } from '../domain/copia'
import { novoTokenDoEvento } from '../domain/token'

export interface ResumoCopia {
  copiadas: number
  puladas: string[]
  pessoas: number
}

/** Famílias ativas de um evento, no formato do cadastro. Respostas (presença) não entram. */
async function lerFamiliasDe(conexao: Firestore, evento: string): Promise<FamiliaEditavel[]> {
  const familias = await getDocs(collection(conexao, `eventos/${evento}/familias`))
  const saida: FamiliaEditavel[] = []
  for (const f of familias.docs) {
    const dados = f.data()
    if (dados.ativa !== true) continue
    const [pessoas, priv] = await Promise.all([
      getDocs(collection(conexao, `eventos/${evento}/familias/${f.id}/pessoas`)),
      getDoc(doc(conexao, `eventos/${evento}/privado/${String(dados.codigo)}`)),
    ])
    const dp = priv.data() ?? {}
    const membros = pessoas.docs
      .filter((p) => p.data().removida !== true)
      .map((p) => {
        const d = p.data()
        return {
          nome: String(d.nome),
          tipo: d.tipo as 'adulto' | 'crianca',
          ...(typeof d.idade === 'number' ? { idade: d.idade } : {}),
          ...(typeof d.foto === 'string' ? { foto: d.foto } : {}),
        }
      })
    if (membros.length === 0) continue
    saida.push({
      nome: String(dados.nome),
      ...(typeof dp.telefone === 'string' ? { telefone: dp.telefone } : {}),
      ...(typeof dp.convidadoDe === 'string' ? { convidadoDe: dp.convidadoDe } : {}),
      pessoas: membros,
    })
  }
  return saida
}

/** Nomes e códigos já usados no destino (inclusive pessoas removidas), para não reaproveitar nenhum. */
async function usadosNo(conexao: Firestore, evento: string): Promise<{ nomes: string[]; usados: CodigosUsados }> {
  const familias = await getDocs(collection(conexao, `eventos/${evento}/familias`))
  const nomes: string[] = []
  const codigosFamilia: string[] = []
  const codigosPessoa: string[] = []
  for (const f of familias.docs) {
    const d = f.data()
    if (typeof d.nome === 'string') nomes.push(d.nome)
    if (typeof d.codigo === 'string') codigosFamilia.push(d.codigo)
    const pessoas = await getDocs(collection(conexao, `eventos/${evento}/familias/${f.id}/pessoas`))
    pessoas.forEach((p) => codigosPessoa.push(p.id))
  }
  return { nomes, usados: { familias: codigosFamilia, pessoas: codigosPessoa } }
}

/**
 * Copia a lista de convidados de `origem` para `destino`. Cada família vai num lote só.
 * Famílias que já existem no destino (pelo nome) são puladas: repetir depois de uma falha não duplica.
 */
export async function copiarListaEm(conexao: Firestore, origem: string, destino: string): Promise<ResumoCopia> {
  if (origem === destino) throw new Error('Escolha outro evento para copiar a lista.')
  const [familiasOrigem, noDestino] = await Promise.all([lerFamiliasDe(conexao, origem), usadosNo(conexao, destino)])
  const plano = planejarCopia(familiasOrigem, noDestino.nomes, noDestino.usados, () => novoTokenDoEvento(destino))

  let pessoas = 0
  for (const grupo of plano.grupos) {
    const lote = writeBatch(conexao)
    for (const op of grupo.ops) {
      const dados = dadosDaOperacao(destino, op.caminho, op.dados)
      lote.set(doc(conexao, `eventos/${destino}/${op.caminho}`), dados, { merge: true })
      if (op.caminho.includes('/pessoas/')) pessoas++
    }
    await lote.commit()
  }
  return { copiadas: plano.grupos.length, puladas: plano.puladas, pessoas }
}

/** Copia a lista de outro evento para o evento que o painel está gerenciando. */
export const copiarListaDe = (origem: string) => copiarListaEm(db, origem, eventoAtual())

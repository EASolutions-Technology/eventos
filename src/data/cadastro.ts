import { collection, deleteField, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { caminhoAtual, caminhoOperacao, dadosDaOperacao, eventoAtual } from './escopo'
import { carregarEstado } from './importar'
import { planejarEdicaoFamilia, planejarNovaFamilia, type CodigosUsados, type FamiliaEditavel } from '../domain/cadastro'
import { dividirEmLotes, type Operacao } from '../domain/importacao'
import { novoTokenDoEvento } from '../domain/token'
import type { Pessoa } from '../domain/tipos'

/** Família do evento atual, como o formulário de edição precisa dela. */
export interface FamiliaParaEditar {
  token: string
  codigo: string
  ingressoId: string
  nome: string
  telefone?: string
  convidadoDe?: string
  /** Pessoas não removidas (inclui as que recusaram). */
  pessoas: (Pessoa & { codigo: string })[]
}

/** Códigos já usados no evento, inclusive de famílias trocadas e pessoas removidas. */
async function codigosUsados(): Promise<CodigosUsados> {
  const estado = await carregarEstado()
  return {
    familias: estado.familias.map((f) => f.codigo),
    pessoas: estado.familias.flatMap((f) => f.pessoas.map((p) => p.codigo)),
  }
}

export async function carregarFamilia(token: string): Promise<FamiliaParaEditar | null> {
  const famSnap = await getDoc(doc(db, caminhoAtual(`familias/${token}`)))
  if (!famSnap.exists()) return null
  const fam = famSnap.data() as { codigo: string; nome: string; ingressoId: string }
  const [pessoas, priv] = await Promise.all([
    getDocs(collection(db, caminhoAtual(`familias/${token}/pessoas`))),
    getDoc(doc(db, caminhoAtual(`privado/${fam.codigo}`))),
  ])
  const dadosPrivados = (priv.exists() ? priv.data() : {}) as { telefone?: string; convidadoDe?: string }
  return {
    token,
    codigo: fam.codigo,
    ingressoId: fam.ingressoId,
    nome: fam.nome,
    telefone: dadosPrivados.telefone,
    convidadoDe: dadosPrivados.convidadoDe,
    pessoas: pessoas.docs
      .filter((d) => d.data().removida !== true)
      .map((d) => ({ ...(d.data() as Pessoa), codigo: d.id }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo)),
  }
}

/** Cadastra uma família nova no evento atual (família, link, ingresso, pessoas). */
export async function salvarNovaFamilia(f: FamiliaEditavel): Promise<void> {
  const usados = await codigosUsados()
  const evento = eventoAtual()
  await gravarOperacoes(planejarNovaFamilia(f, usados, () => novoTokenDoEvento(evento)))
}

/** Grava a edição de uma família já cadastrada. */
export async function salvarEdicaoFamilia(atual: FamiliaParaEditar, f: FamiliaEditavel): Promise<void> {
  const usados = await codigosUsados()
  await gravarOperacoes(planejarEdicaoFamilia(atual, f, usados))
}

/** Grava operações (caminhos relativos ao evento) em lotes de até 400. Repetir depois de uma falha é seguro. */
async function gravarOperacoes(ops: Operacao[]): Promise<void> {
  const evento = eventoAtual()
  for (const lote of dividirEmLotes(ops, 400)) {
    const batch = writeBatch(db)
    for (const op of lote) {
      const ref = doc(db, caminhoOperacao(evento, op.caminho))
      if (op.excluir) {
        batch.delete(ref)
        continue
      }
      const apagar = Object.fromEntries((op.apagarCampos ?? []).map((c) => [c, deleteField()]))
      batch.set(ref, { ...dadosDaOperacao(evento, op.caminho, op.dados), ...apagar }, { merge: true })
    }
    await batch.commit()
  }
}

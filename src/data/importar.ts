import { collection, collectionGroup, deleteField, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { dividirEmLotes, type EstadoAtual, type PlanoImportacao } from '../domain/importacao'
import type { Familia, Pessoa } from '../domain/tipos'

/** Lê do Firestore tudo o que o plano precisa comparar (só os noivos têm permissão). */
export async function carregarEstado(): Promise<EstadoAtual> {
  const [fams, pessoas, priv, ings, cfg] = await Promise.all([
    getDocs(collection(db, 'familias')),
    getDocs(collectionGroup(db, 'pessoas')),
    getDocs(collection(db, 'privado')),
    getDocs(collection(db, 'ingressos')),
    getDoc(doc(db, 'config/publico')),
  ])
  const familias: EstadoAtual['familias'] = fams.docs.map((d) => ({ ...(d.data() as Familia), token: d.id, pessoas: [] }))
  for (const d of pessoas.docs) {
    const token = d.ref.parent.parent!.id
    familias.find((f) => f.token === token)?.pessoas.push({ ...(d.data() as Pessoa), codigo: d.id, token })
  }
  const privado: EstadoAtual['privado'] = {}
  priv.forEach((d) => (privado[d.id] = d.data() as EstadoAtual['privado'][string]))
  const ingressos: EstadoAtual['ingressos'] = {}
  ings.forEach((d) => (ingressos[d.id] = d.data() as EstadoAtual['ingressos'][string]))
  return { familias, privado, ingressos, config: cfg.exists() ? (cfg.data() as EstadoAtual['config']) : null }
}

/**
 * Grava as operações em lotes de até 400. Cada operação é um valor absoluto com merge,
 * então repetir a importação depois de uma falha completa o que faltou.
 */
export async function aplicarImportacao(plano: PlanoImportacao): Promise<void> {
  if (plano.erros.length) throw new Error('A importação tem erros e não pode ser gravada.')
  for (const lote of dividirEmLotes(plano.operacoes, 400)) {
    const batch = writeBatch(db)
    for (const op of lote) {
      const apagar = Object.fromEntries((op.apagarCampos ?? []).map((c) => [c, deleteField()]))
      batch.set(doc(db, op.caminho), { ...op.dados, ...apagar }, { merge: true })
    }
    await batch.commit()
  }
}

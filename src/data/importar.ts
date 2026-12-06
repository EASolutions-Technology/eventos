import { collection, collectionGroup, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { db } from './firebase'
import { caminhoAtual, caminhoEvento, eventoAtual } from './escopo'
import type { EstadoAtual } from '../domain/importacao'
import type { Familia, Pessoa } from '../domain/tipos'

/** Lê do Firestore as famílias, pessoas, ingressos e o evento atual (só os noivos têm permissão). */
export async function carregarEstado(opcoes: { completo?: boolean } = {}): Promise<EstadoAtual> {
  const evento = eventoAtual()
  const daEvento = (grupo: string) => query(collectionGroup(db, grupo), where('eventoId', '==', evento))
  // "completo": também as reservas e vagas ocupadas (reservas e vagas da lista de presentes).
  const extras = opcoes.completo
    ? await Promise.all([getDocs(daEvento('reservas')), getDocs(daEvento('vagas'))])
    : null
  const [fams, pessoas, priv, ings, cfg] = await Promise.all([
    getDocs(collection(db, caminhoAtual('familias'))),
    getDocs(daEvento('pessoas')),
    getDocs(collection(db, caminhoAtual('privado'))),
    getDocs(collection(db, caminhoAtual('ingressos'))),
    getDoc(doc(db, caminhoEvento(evento))),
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
  return {
    familias, privado, ingressos, config: cfg.exists() ? (cfg.data() as EstadoAtual['config']) : null,
    ...(extras
      ? { reservas: extras[0].docs.map((d) => d.ref.path), vagas: extras[1].docs.map((d) => d.ref.path), reservasPagas: extras[0].docs.filter((d) => d.data().pago === true).length }
      : {}),
  }
}

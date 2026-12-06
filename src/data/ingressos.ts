import { collection, collectionGroup, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { corrigirEntradaEm, registrarEntradaEm } from './entrada'
import { montarPortaria, type ItemPortaria } from '../domain/portaria'
import type { Pessoa } from '../domain/tipos'

type FamiliaDoc = { codigo: string; nome: string; ingressoId: string; ativa: boolean }

/**
 * Dados da portaria em tempo real: famílias ativas, pessoas e ingressos (a portaria não lê `privado`).
 * `aoVivo` é falso quando os dados vêm do cache do aparelho (sem conexão).
 */
export function ouvirPortaria(cb: (itens: ItemPortaria[], aoVivo: boolean) => void, erro: () => void): () => void {
  let familias: (FamiliaDoc & { token: string })[] | null = null
  let pessoas: (Pessoa & { token: string })[] | null = null
  let ingressos: Record<string, { token: string; nomeFamilia: string; mesa?: string; entraram?: number }> | null = null
  let aoVivo = true
  const emitir = () => {
    if (familias && pessoas && ingressos) cb(montarPortaria(familias, pessoas, ingressos), aoVivo)
  }
  const paradas = [
    onSnapshot(collection(db, 'familias'), (s) => {
      familias = s.docs.map((d) => ({ ...(d.data() as FamiliaDoc), token: d.id }))
      emitir()
    }, erro),
    onSnapshot(collectionGroup(db, 'pessoas'), (s) => {
      pessoas = s.docs.map((d) => ({ ...(d.data() as Pessoa), codigo: d.id, token: d.ref.parent.parent!.id }))
      emitir()
    }, erro),
    onSnapshot(collection(db, 'ingressos'), { includeMetadataChanges: true }, (s) => {
      aoVivo = !s.metadata.fromCache
      ingressos = {}
      s.forEach((d) => (ingressos![d.id] = d.data() as { token: string; nomeFamilia: string }))
      emitir()
    }, erro),
  ]
  return () => paradas.forEach((p) => p())
}

export const registrarEntrada = (ingressoId: string, quantos: number) => registrarEntradaEm(db, ingressoId, quantos)
export const corrigirEntrada = (ingressoId: string, entraram: number) => corrigirEntradaEm(db, ingressoId, entraram)

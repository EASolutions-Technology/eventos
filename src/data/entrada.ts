import {
  collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, updateDoc, where, type Firestore,
} from 'firebase/firestore'
import { eventoAtual } from './escopo'
import { avaliar, confirmadosDe } from '../domain/entrada'
import type { Pessoa } from '../domain/tipos'

class Repetir extends Error {}

/** Caminho dentro do evento que a portaria está gerenciando. */
const dentro = (rel: string) => `eventos/${eventoAtual()}/${rel}`

/** Família ativa dona do ingresso. O token do ingresso pode estar atrasado (raro): procura pela família. */
async function acharFamilia(db: Firestore, ingressoId: string): Promise<{ token: string } | null> {
  const ing = await getDoc(doc(db, dentro(`ingressos/${ingressoId}`)))
  if (!ing.exists()) return null
  const token = ing.data().token as string | undefined
  if (token) {
    const f = await getDoc(doc(db, dentro(`familias/${token}`))).catch(() => null)
    if (f?.exists() && f.data().ativa === true && f.data().ingressoId === ingressoId) return { token }
  }
  const r = await getDocs(query(collection(db, dentro('familias')), where('ingressoId', '==', ingressoId), where('ativa', '==', true)))
  return r.empty ? null : { token: r.docs[0].id }
}

/**
 * Registra a entrada de `quantos` pessoas. Tudo numa transação que relê o ingresso e as pessoas:
 * duas portarias lendo o mesmo QR juntas nunca fazem `entraram` passar do confirmado.
 * (As regras não conseguem contar pessoas; quem garante o limite é esta transação.)
 */
export async function registrarEntradaEm(db: Firestore, ingressoId: string, quantos: number): Promise<{ ok: boolean; restam: number }> {
  let ultima: unknown
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    try {
      return await tentar(db, ingressoId, quantos)
    } catch (e) {
      const codigo = (e as { code?: string }).code
      // Quem perde a corrida pode receber permission-denied (a regra exige que `entraram` aumente
      // em relação ao valor atual). Refazer relê o novo total e responde ok:false.
      if (!(e instanceof Repetir) && codigo !== 'permission-denied' && codigo !== 'aborted') throw e
      ultima = e
    }
  }
  throw ultima
}

async function tentar(db: Firestore, ingressoId: string, quantos: number) {
  const familia = await acharFamilia(db, ingressoId)
  if (!familia) throw new Error('Ingresso não encontrado.')
  const codigos = (await getDocs(collection(db, dentro(`familias/${familia.token}/pessoas`)))).docs.map((d) => d.id)

  return runTransaction(db, async (t) => {
    const ingRef = doc(db, dentro(`ingressos/${ingressoId}`))
    const ing = await t.get(ingRef)
    if (!ing.exists()) throw new Error('Ingresso não encontrado.')
    const fam = await t.get(doc(db, dentro(`familias/${familia.token}`)))
    if (!fam.exists() || fam.data().ativa !== true) throw new Repetir()
    const pessoas = await Promise.all(codigos.map((c) => t.get(doc(db, dentro(`familias/${familia.token}/pessoas/${c}`)))))
    const lista = pessoas.filter((p) => p.exists()).map((p) => ({ ...(p.data() as Pessoa), codigo: p.id }))

    const entraram = (ing.data().entraram as number | undefined) ?? 0
    const { restam } = avaliar(confirmadosDe(lista), entraram)
    if (!Number.isInteger(quantos) || quantos < 1 || quantos > restam) return { ok: false, restam }

    t.update(ingRef, {
      entraram: entraram + quantos,
      ...(ing.data().primeiraEntrada ? {} : { primeiraEntrada: serverTimestamp() }),
    })
    return { ok: true, restam: restam - quantos }
  })
}

/** Correção de entrada: só os noivos (as regras exigem). */
export async function corrigirEntradaEm(db: Firestore, ingressoId: string, entraram: number): Promise<void> {
  if (!Number.isInteger(entraram) || entraram < 0) throw new Error('Número inválido.')
  await updateDoc(doc(db, dentro(`ingressos/${ingressoId}`)), { entraram })
}

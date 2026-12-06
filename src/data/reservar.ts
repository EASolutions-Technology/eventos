import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore'
import { normalizarNome } from '../domain/nome'
import { eventoDoToken } from '../domain/token'

/**
 * Reserva uma vaga do presente. Tudo numa transação: se duas famílias disputam a última vaga,
 * uma recebe 'ok' e a outra 'esgotado'. Só importa o `db`, para os testes usarem o emulador.
 * O evento vem do token. Dentro dele: presentes/{id}/vagas/{0..quantidade-1}; reserva: familias/{token}/reservas/{id}_{n}.
 */
export async function reservarEm(db: Firestore, token: string, presenteId: string, nomeConvidado: string): Promise<'ok' | 'esgotado'> {
  const nome = normalizarNome(nomeConvidado)
  if (nome === null) throw new Error('Nome inválido.')

  // Quem perde a corrida pode receber permission-denied: a vaga já existe e a regra trata o segundo
  // set como alteração (negada) antes de checar a concorrência. Refazer relê e devolve 'esgotado'
  // (ou escolhe outra vaga). Uma recusa de verdade se repete e acaba sendo lançada.
  let ultima: unknown
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      return await tentar(db, token, presenteId, nome)
    } catch (e) {
      const codigo = (e as { code?: string }).code
      if (codigo !== 'permission-denied' && codigo !== 'aborted') throw e
      ultima = e
    }
  }
  throw ultima
}

function tentar(db: Firestore, token: string, presenteId: string, nome: string): Promise<'ok' | 'esgotado'> {
  return runTransaction(db, async (t) => {
    const evento = eventoDoToken(token)
    const base = `eventos/${evento}`
    const familia = await t.get(doc(db, `${base}/familias/${token}`))
    if (!familia.exists()) throw new Error('Família não encontrada.')
    const presente = await t.get(doc(db, `${base}/presentes/${presenteId}`))
    if (!presente.exists() || presente.data().ativo !== true) throw new Error('Presente indisponível.')

    const quantidade = presente.data().quantidade as number
    const vagas = await Promise.all(
      Array.from({ length: quantidade }, (_, n) => t.get(doc(db, `${base}/presentes/${presenteId}/vagas/${n}`))),
    )
    const livre = vagas.findIndex((v) => !v.exists())
    if (livre === -1) return 'esgotado' as const

    const codigo = familia.data().codigo as string
    t.set(doc(db, `${base}/presentes/${presenteId}/vagas/${livre}`), { ocupada: true, familia: codigo, eventoId: evento })
    t.set(doc(db, `${base}/familias/${token}/reservas/${presenteId}_${livre}`), {
      presenteId, vaga: livre, nomeConvidado: nome, pago: false, criadoEm: serverTimestamp(), eventoId: evento,
    })
    return 'ok' as const
  })
}

import {
  addDoc, collection, collectionGroup, deleteDoc, deleteField, doc, getDoc, serverTimestamp, onSnapshot, query, runTransaction, Timestamp, updateDoc, where,
} from 'firebase/firestore'
import { db } from './firebase'
import { reservarEm } from './reservar'
import { caminhoAtual, caminhoDoEvento, caminhoDoToken, eventoAtual } from './escopo'
import { FalhaSalvar } from '../domain/erros'
import type { DadosPresente } from '../domain/presentes'
import type { Presente } from '../domain/tipos'

export interface PresenteComVagas extends Presente {
  ocupadas: number[]
}
export interface ReservaLida {
  id: string
  token: string
  presenteId: string
  vaga: number
  nomeConvidado: string
  pago: boolean
  criadoEm?: Date
}

/**
 * Presentes e vagas ocupadas em tempo real. O convidado vê só os ativos; os noivos veem todos.
 * `evento`: o do token (convidado) ou, se omitido, o que o painel está gerenciando.
 */
export function ouvirPresentes(
  opcoes: { todos: boolean; evento?: string },
  cb: (lista: PresenteComVagas[]) => void,
  erro: () => void,
): () => void {
  const evento = opcoes.evento ?? eventoAtual()
  let presentes: Presente[] | null = null
  let vagas: Record<string, number[]> | null = null
  const emitir = () => {
    if (presentes && vagas) cb(presentes.map((p) => ({ ...p, ocupadas: vagas![p.id] ?? [] })))
  }
  const colecao = collection(db, caminhoDoEvento(evento, 'presentes'))
  const consulta = opcoes.todos ? colecao : query(colecao, where('ativo', '==', true))
  const a = onSnapshot(consulta, (s) => {
    presentes = s.docs.map((d) => {
      const x = d.data()
      const atualizado = x.valorAtualizadoEm as Timestamp | undefined
      return { ...(x as Omit<Presente, 'id'>), id: d.id, ...(atualizado?.toDate ? { valorAtualizadoEm: atualizado.toDate() } : {}) }
    }).sort((x, y) => x.titulo.localeCompare(y.titulo, 'pt-BR'))
    emitir()
  }, erro)
  const b = onSnapshot(query(collectionGroup(db, 'vagas'), where('eventoId', '==', evento)), (s) => {
    vagas = {}
    for (const d of s.docs) (vagas[d.ref.parent.parent!.id] ??= []).push(Number(d.id))
    emitir()
  }, erro)
  return () => { a(); b() }
}

const lerReserva = (d: { id: string; data: () => Record<string, unknown>; ref: { parent: { parent: { id: string } | null } } }): ReservaLida => {
  const x = d.data()
  return {
    id: d.id, token: d.ref.parent.parent!.id, presenteId: x.presenteId as string, vaga: x.vaga as number,
    nomeConvidado: x.nomeConvidado as string, pago: x.pago === true,
    criadoEm: x.criadoEm ? (x.criadoEm as Timestamp).toDate() : undefined,
  }
}

export function ouvirReservasDaFamilia(token: string, cb: (r: ReservaLida[]) => void, erro: () => void): () => void {
  return onSnapshot(collection(db, caminhoDoToken(token, `familias/${token}/reservas`)), (s) => cb(s.docs.map(lerReserva)), erro)
}

/** Todas as reservas do evento atual (só os noivos leem). O painel filtra as de famílias ativas. */
export function ouvirReservasAdmin(cb: (r: ReservaLida[]) => void, erro: () => void): () => void {
  return onSnapshot(query(collectionGroup(db, 'reservas'), where('eventoId', '==', eventoAtual())), (s) => cb(s.docs.map(lerReserva)), erro)
}

const LIMITE_MS = 10_000

export async function reservar(token: string, presenteId: string, nome: string): Promise<'ok' | 'esgotado'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new FalhaSalvar('sem-internet')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      reservarEm(db, token, presenteId, nome),
      new Promise<never>((_, rej) => (timer = setTimeout(() => rej(new FalhaSalvar('sem-internet')), LIMITE_MS))),
    ])
  } catch (e) {
    if (e instanceof FalhaSalvar) throw e
    if ((e as { code?: string }).code === 'permission-denied') {
      // Link inválido só se a família deixou de ser legível; do contrário foi disputa pela vaga: tentar de novo.
      const legivel = await getDoc(doc(db, caminhoDoToken(token, `familias/${token}`))).then(() => true, () => false)
      throw new FalhaSalvar(legivel ? 'sem-internet' : 'invalido')
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export async function salvarPresente(d: DadosPresente, id?: string): Promise<void> {
  const base = { titulo: d.titulo.trim(), tipo: d.tipo, quantidade: d.quantidade }
  if (id) {
    // o valor de referência mudou? então registra quando foi consultado (para o aviso "confira na loja")
    const atual = (await getDoc(doc(db, caminhoAtual(`presentes/${id}`)))).data()
    const mudouValor = d.valor !== undefined && d.valor !== atual?.valor
    await updateDoc(doc(db, caminhoAtual(`presentes/${id}`)), {
      ...base,
      valor: d.valor ?? deleteField(),
      valorCota: d.valorCota ?? deleteField(),
      link: d.link ?? deleteField(),
      imagem: d.imagem ?? deleteField(),
      ...(d.valor === undefined ? { valorAtualizadoEm: deleteField() } : mudouValor ? { valorAtualizadoEm: serverTimestamp() } : {}),
    })
  } else {
    await addDoc(collection(db, caminhoAtual('presentes')), {
      ...base,
      ...(d.valor !== undefined ? { valor: d.valor, valorAtualizadoEm: serverTimestamp() } : {}),
      ...(d.valorCota !== undefined ? { valorCota: d.valorCota } : {}),
      ...(d.link ? { link: d.link } : {}),
      ...(d.imagem ? { imagem: d.imagem } : {}),
      ativo: true,
    })
  }
}

export const definirAtivo = (id: string, ativo: boolean) => updateDoc(doc(db, caminhoAtual(`presentes/${id}`)), { ativo })

/** Confere que a família ainda é a ativa: tela velha depois de trocar o link gravaria na cópia antiga. */
async function naFamiliaAtiva<T>(token: string, fn: (t: Parameters<Parameters<typeof runTransaction>[1]>[0]) => Promise<T>): Promise<T> {
  return runTransaction(db, async (t) => {
    const f = await t.get(doc(db, caminhoDoToken(token, `familias/${token}`)))
    if (!f.exists() || f.data().ativa !== true) throw new Error('O link desta família foi trocado. Tente de novo.')
    return fn(t)
  })
}

export const marcarPago = (token: string, reservaId: string, pago: boolean) =>
  naFamiliaAtiva(token, async (t) => {
    t.update(doc(db, caminhoDoToken(token, `familias/${token}/reservas/${reservaId}`)), { pago })
  })

/** Libera: apaga a reserva e a vaga juntas, para o presente voltar a ficar disponível. */
export const liberar = (token: string, reservaId: string) =>
  naFamiliaAtiva(token, async (t) => {
    const ref = doc(db, caminhoDoToken(token, `familias/${token}/reservas/${reservaId}`))
    const r = await t.get(ref)
    if (!r.exists()) return
    t.delete(doc(db, caminhoDoToken(token, `presentes/${r.data().presenteId}/vagas/${r.data().vaga}`)))
    t.delete(ref)
  })

/** Libera uma vaga ocupada que ficou sem reserva visível (por exemplo, depois de uma troca de link interrompida). */
export const liberarVaga = (presenteId: string, vaga: number) => deleteDoc(doc(db, caminhoAtual(`presentes/${presenteId}/vagas/${vaga}`)))

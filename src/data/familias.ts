import {
  collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, query, runTransaction, where, writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'
import { dividirEmLotes, igual, type Operacao } from '../domain/importacao'
import { montarLista, type ItemLista } from '../domain/lista'
import { planejarTroca, type DocComId } from '../domain/troca'
import { novoToken } from '../domain/token'
import type { Pessoa, Presenca } from '../domain/tipos'

type Estado = {
  familias: { token: string; codigo: string; nome: string; ativa: boolean }[]
  pessoas: (Pessoa & { token: string })[]
  privado: Record<string, { token: string; telefone?: string; convidadoDe?: string; mesa?: string }>
}

/** Lista em tempo real (só famílias ativas). Devolve a função que para de ouvir. */
export function ouvirFamilias(cb: (itens: ItemLista[]) => void, aoFalhar?: (e: Error) => void): () => void {
  const estado: Estado = { familias: [], pessoas: [], privado: {} }
  const pronto = { familias: false, pessoas: false, privado: false }
  const emitir = () => {
    if (pronto.familias && pronto.pessoas && pronto.privado) cb(montarLista(estado.familias, estado.pessoas, estado.privado))
  }
  const falha = (e: Error) => aoFalhar?.(e)
  const paradas = [
    onSnapshot(query(collection(db, 'familias'), where('ativa', '==', true)), (s) => {
      estado.familias = s.docs.map((d) => ({ token: d.id, ...(d.data() as { codigo: string; nome: string; ativa: boolean }) }))
      pronto.familias = true
      emitir()
    }, falha),
    onSnapshot(collectionGroup(db, 'pessoas'), (s) => {
      estado.pessoas = s.docs.map((d) => ({ ...(d.data() as Pessoa), codigo: d.id, token: d.ref.parent.parent!.id }))
      pronto.pessoas = true
      emitir()
    }, falha),
    onSnapshot(collection(db, 'privado'), (s) => {
      estado.privado = {}
      s.forEach((d) => (estado.privado[d.id] = d.data() as { token: string; telefone?: string; convidadoDe?: string; mesa?: string }))
      pronto.privado = true
      emitir()
    }, falha),
  ]
  return () => paradas.forEach((p) => p())
}

async function gravar(ops: Operacao[]) {
  for (const lote of dividirEmLotes(ops, 400)) {
    const b = writeBatch(db)
    for (const op of lote) b.set(doc(db, op.caminho), op.dados, { merge: true })
    await b.commit()
  }
}

const lerSub = async (token: string, sub: 'pessoas' | 'reservas'): Promise<DocComId[]> =>
  (await getDocs(collection(db, `familias/${token}/${sub}`))).docs.map((d) => ({ id: d.id, dados: d.data() }))

/**
 * Gera um link novo para a família. Ordem: copia tudo para uma família nova inativa; troca
 * tudo de uma vez num lote atômico; por fim recopia o que mudou durante a troca.
 */
export async function trocarLink(token: string): Promise<string> {
  const snap = await getDoc(doc(db, 'familias', token))
  if (!snap.exists() || snap.data().ativa !== true) throw new Error('Este link já foi trocado.')
  const f = snap.data() as { codigo: string; nome: string; ingressoId: string }
  const novo = novoToken()
  const [pessoas, reservas, ingresso, privado] = await Promise.all([
    lerSub(token, 'pessoas'),
    lerSub(token, 'reservas'),
    getDoc(doc(db, 'ingressos', f.ingressoId)),
    getDoc(doc(db, 'privado', f.codigo)),
  ])
  const plano = planejarTroca({
    antiga: { token, ...f }, pessoas, reservas, novoToken: novo,
    temIngresso: ingresso.exists(), temPrivado: privado.exists(),
  })
  await gravar(plano.copias)
  // Transação: se outra aba trocou o link no meio, aborta em vez de deixar duas famílias ativas.
  await runTransaction(db, async (t) => {
    const atual = await t.get(doc(db, 'familias', token))
    if (!atual.exists() || atual.data().ativa !== true) throw new Error('Este link já foi trocado.')
    for (const op of plano.troca) t.set(doc(db, op.caminho), op.dados, { merge: true })
  })

  // A antiga já está inativa (o convidado não grava mais nela): recopia o que mudou no meio do caminho.
  const [p2, r2] = await Promise.all([lerSub(token, 'pessoas'), lerSub(token, 'reservas')])
  const [p3, r3] = await Promise.all([lerSub(novo, 'pessoas'), lerSub(novo, 'reservas')])
  const mudou = (a: DocComId[], b: DocComId[], sub: string): Operacao[] =>
    a.filter((x) => !igual(x.dados, b.find((y) => y.id === x.id)?.dados)).map((x) => ({ caminho: `familias/${novo}/${sub}/${x.id}`, dados: x.dados }))
  await gravar([...mudou(p2, p3, 'pessoas'), ...mudou(r2, r3, 'reservas')])
  return novo
}

/** Alteração do noivo numa pessoa. Confere que a família ainda é a ativa (tela velha depois de trocar o link). */
async function alterarPessoa(token: string, codigo: string, campos: Record<string, unknown>): Promise<void> {
  await runTransaction(db, async (t) => {
    const f = await t.get(doc(db, 'familias', token))
    if (!f.exists() || f.data().ativa !== true) throw new Error('O link desta família foi trocado. Tente de novo.')
    t.update(doc(db, `familias/${token}/pessoas/${codigo}`), campos)
  })
}

export const alterarPresenca = (token: string, codigo: string, presenca: Presenca) => alterarPessoa(token, codigo, { presenca })
export const decidir = (token: string, codigo: string, situacao: 'aprovada' | 'recusada') => alterarPessoa(token, codigo, { situacao })

// Funções do convidado ficam em ./convidado (a tela do convidado não carrega o código do painel).
export { responder, corrigirNome, pedirPessoa } from './convidado'

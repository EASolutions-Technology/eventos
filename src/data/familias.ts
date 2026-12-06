import {
  collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, query, runTransaction, where, writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'
import { caminhoAtual, caminhoDoToken, caminhoOperacao, dadosDaOperacao, eventoAtual } from './escopo'
import { dividirEmLotes, igual, type Operacao } from '../domain/importacao'
import { montarLista, type ItemLista } from '../domain/lista'
import { planejarTroca, type DocComId } from '../domain/troca'
import { eventoDoToken, novoTokenDoEvento } from '../domain/token'
import type { Pessoa, Presenca } from '../domain/tipos'

type Estado = {
  familias: { token: string; codigo: string; nome: string; ativa: boolean }[]
  pessoas: (Pessoa & { token: string })[]
  privado: Record<string, { token: string; telefone?: string; convidadoDe?: string; mesa?: string }>
}

/** Lista em tempo real (só famílias ativas) do evento atual. Devolve a função que para de ouvir. */
export function ouvirFamilias(cb: (itens: ItemLista[]) => void, aoFalhar?: (e: Error) => void): () => void {
  const evento = eventoAtual()
  const estado: Estado = { familias: [], pessoas: [], privado: {} }
  const pronto = { familias: false, pessoas: false, privado: false }
  const emitir = () => {
    if (pronto.familias && pronto.pessoas && pronto.privado) cb(montarLista(estado.familias, estado.pessoas, estado.privado))
  }
  const falha = (e: Error) => aoFalhar?.(e)
  const paradas = [
    onSnapshot(query(collection(db, caminhoAtual('familias')), where('ativa', '==', true)), (s) => {
      estado.familias = s.docs.map((d) => ({ token: d.id, ...(d.data() as { codigo: string; nome: string; ativa: boolean }) }))
      pronto.familias = true
      emitir()
    }, falha),
    onSnapshot(query(collectionGroup(db, 'pessoas'), where('eventoId', '==', evento)), (s) => {
      estado.pessoas = s.docs.map((d) => ({ ...(d.data() as Pessoa), codigo: d.id, token: d.ref.parent.parent!.id }))
      pronto.pessoas = true
      emitir()
    }, falha),
    onSnapshot(collection(db, caminhoAtual('privado')), (s) => {
      estado.privado = {}
      s.forEach((d) => (estado.privado[d.id] = d.data() as { token: string; telefone?: string; convidadoDe?: string; mesa?: string }))
      pronto.privado = true
      emitir()
    }, falha),
  ]
  return () => paradas.forEach((p) => p())
}

/** Grava operações (caminhos relativos ao evento) em lotes de até 400. */
async function gravar(evento: string, ops: Operacao[]) {
  for (const lote of dividirEmLotes(ops, 400)) {
    const b = writeBatch(db)
    for (const op of lote) {
      b.set(doc(db, caminhoOperacao(evento, op.caminho)), dadosDaOperacao(evento, op.caminho, op.dados), { merge: true })
    }
    await b.commit()
  }
}

const lerSub = async (token: string, sub: 'pessoas' | 'reservas'): Promise<DocComId[]> =>
  (await getDocs(collection(db, caminhoDoToken(token, `familias/${token}/${sub}`)))).docs.map((d) => ({ id: d.id, dados: d.data() }))

/**
 * Gera um link novo para a família. Ordem: copia tudo para uma família nova inativa; troca
 * tudo de uma vez num lote atômico; por fim recopia o que mudou durante a troca.
 */
export async function trocarLink(token: string): Promise<string> {
  const evento = eventoDoToken(token)
  const famRef = doc(db, caminhoDoToken(token, `familias/${token}`))
  const snap = await getDoc(famRef)
  if (!snap.exists() || snap.data().ativa !== true) throw new Error('Este link já foi trocado.')
  const f = snap.data() as { codigo: string; nome: string; ingressoId: string }
  const novo = novoTokenDoEvento(evento)
  const [pessoas, reservas, ingresso, privado] = await Promise.all([
    lerSub(token, 'pessoas'),
    lerSub(token, 'reservas'),
    getDoc(doc(db, caminhoDoToken(token, `ingressos/${f.ingressoId}`))),
    getDoc(doc(db, caminhoDoToken(token, `privado/${f.codigo}`))),
  ])
  const plano = planejarTroca({
    antiga: { token, ...f }, pessoas, reservas, novoToken: novo,
    temIngresso: ingresso.exists(), temPrivado: privado.exists(),
  })
  await gravar(evento, plano.copias)
  // Transação: se outra aba trocou o link no meio, aborta em vez de deixar duas famílias ativas.
  await runTransaction(db, async (t) => {
    const atual = await t.get(famRef)
    if (!atual.exists() || atual.data().ativa !== true) throw new Error('Este link já foi trocado.')
    for (const op of plano.troca) t.set(doc(db, caminhoOperacao(evento, op.caminho)), dadosDaOperacao(evento, op.caminho, op.dados), { merge: true })
  })

  // A antiga já está inativa (o convidado não grava mais nela): recopia o que mudou no meio do caminho.
  const [p2, r2] = await Promise.all([lerSub(token, 'pessoas'), lerSub(token, 'reservas')])
  const [p3, r3] = await Promise.all([lerSub(novo, 'pessoas'), lerSub(novo, 'reservas')])
  const mudou = (a: DocComId[], b: DocComId[], sub: string): Operacao[] =>
    a.filter((x) => !igual(x.dados, b.find((y) => y.id === x.id)?.dados)).map((x) => ({ caminho: `familias/${novo}/${sub}/${x.id}`, dados: x.dados }))
  await gravar(evento, [...mudou(p2, p3, 'pessoas'), ...mudou(r2, r3, 'reservas')])
  return novo
}

/** Alteração do noivo numa pessoa. Confere que a família ainda é a ativa (tela velha depois de trocar o link). */
async function alterarPessoa(token: string, codigo: string, campos: Record<string, unknown>): Promise<void> {
  await runTransaction(db, async (t) => {
    const f = await t.get(doc(db, caminhoDoToken(token, `familias/${token}`)))
    if (!f.exists() || f.data().ativa !== true) throw new Error('O link desta família foi trocado. Tente de novo.')
    t.update(doc(db, caminhoDoToken(token, `familias/${token}/pessoas/${codigo}`)), campos)
  })
}

export const alterarPresenca = (token: string, codigo: string, presenca: Presenca) => alterarPessoa(token, codigo, { presenca })
export const decidir = (token: string, codigo: string, situacao: 'aprovada' | 'recusada') => alterarPessoa(token, codigo, { situacao })

// Funções do convidado ficam em ./convidado (a tela do convidado não carrega o código do painel).
export { responder, corrigirNome, pedirPessoa } from './convidado'
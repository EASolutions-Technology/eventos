import { doc, collection, getDoc, onSnapshot, setDoc, Timestamp, updateDoc } from 'firebase/firestore'
import { db } from './firebase'
import { caminhoDoToken, caminhoEvento } from './escopo'
import { FalhaSalvar } from '../domain/erros'
import { idadeValida } from '../domain/idade'
import { normalizarNome } from '../domain/nome'
import { EVENTO_PADRAO, eventoDoToken, novoCodigoPessoa } from '../domain/token'
import type { ConfigPublica, Pessoa, Tipo } from '../domain/tipos'

export type EstadoFamilia =
  | { estado: 'carregando' }
  | { estado: 'invalido' }
  | { estado: 'ok'; nome: string; ingressoId?: string; pessoas: Pessoa[] }

const colador = new Intl.Collator('pt-BR', { sensitivity: 'base' })

const famDoc = (token: string) => doc(db, caminhoDoToken(token, `familias/${token}`))
const pessoaDoc = (token: string, codigo: string) => doc(db, caminhoDoToken(token, `familias/${token}/pessoas/${codigo}`))
const pessoasCol = (token: string) => collection(db, caminhoDoToken(token, `familias/${token}/pessoas`))
const eventoDocDoToken = (token: string) => doc(db, caminhoEvento(eventoDoToken(token)))

/** Escuta a família e as pessoas dela. Sempre com callback de erro: sem ele o SDK escreve o token no console. */
export function ouvirConvidado(token: string, cb: (e: EstadoFamilia) => void): () => void {
  let nome: string | null = null
  let ingressoId: string | undefined
  let pessoas: Pessoa[] | null = null
  let invalido = false
  const emitir = () => {
    if (invalido) return cb({ estado: 'invalido' })
    if (nome === null || pessoas === null) return cb({ estado: 'carregando' })
    const visiveis = pessoas
      .filter((p) => !p.removida && p.situacao !== 'recusada')
      .sort((a, b) => Number(a.situacao === 'pendente') - Number(b.situacao === 'pendente') || colador.compare(a.nome, b.nome))
    cb({ estado: 'ok', nome, ingressoId, pessoas: visiveis })
  }
  const falhou = () => {
    invalido = true // família inexistente e desativada caem aqui (permission-denied)
    emitir()
  }
  const p1 = onSnapshot(
    famDoc(token),
    { includeMetadataChanges: true },
    (s) => {
      if (!s.exists()) {
        if (!s.metadata.fromCache) falhou() // do cache pode ser só falta de conexão
        return
      }
      invalido = false
      nome = s.data().nome as string
      ingressoId = s.data().ingressoId as string | undefined
      emitir()
    },
    falhou,
  )
  const p2 = onSnapshot(
    pessoasCol(token),
    (s) => {
      pessoas = s.docs.map((d) => ({ ...(d.data() as Pessoa), codigo: d.id }))
      emitir()
    },
    falhou,
  )
  return () => {
    p1()
    p2()
  }
}

/** Configuração pública de um evento. Sem evento, o do casamento original (página inicial pública). */
export function ouvirConfigPublica(
  cb: (c: ConfigPublica | null) => void,
  erro: () => void,
  evento: string = EVENTO_PADRAO,
): () => void {
  return onSnapshot(
    doc(db, caminhoEvento(evento)),
    (s) => {
      if (!s.exists()) return cb(null)
      const d = s.data()
      const inicio = d.inicio as Timestamp | undefined
      cb({
        ...(d as ConfigPublica),
        dataLimite: d.dataLimite ? (d.dataLimite as Timestamp).toDate() : null,
        inicio: typeof inicio?.toDate === 'function' ? inicio.toDate() : null,
      })
    },
    erro,
  )
}

const LIMITE_MS = 10_000
const codigoDe = (e: unknown) => (e as { code?: string }).code

/** Por que as regras recusaram? Link que deixou de valer, prazo vencido, ou outra coisa (tentar de novo). */
async function explicarRecusa(token: string): Promise<FalhaSalvar> {
  try {
    await getDoc(famDoc(token))
  } catch (e) {
    return new FalhaSalvar(codigoDe(e) === 'permission-denied' ? 'invalido' : 'sem-internet')
  }
  try {
    const limite = (await getDoc(eventoDocDoToken(token))).data()?.dataLimite as Timestamp | null | undefined
    if (limite && limite.toMillis() <= Date.now()) return new FalhaSalvar('encerrado')
  } catch {
    /* sem resposta: cai em "tente novamente" */
  }
  return new FalhaSalvar('sem-internet')
}

/** Gravação offline não falha sozinha (fica na fila): por isso há checagem de rede e limite de tempo. */
async function salvar(token: string, op: () => Promise<unknown>): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new FalhaSalvar('sem-internet')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      op(),
      new Promise((_, rej) => (timer = setTimeout(() => rej(new FalhaSalvar('sem-internet')), LIMITE_MS))),
    ])
  } catch (e) {
    if (e instanceof FalhaSalvar) throw e
    if (codigoDe(e) === 'permission-denied') throw await explicarRecusa(token)
    throw new FalhaSalvar('sem-internet')
  } finally {
    clearTimeout(timer)
  }
}

export const responder = (token: string, codigo: string, presenca: 'confirmado' | 'nao') =>
  salvar(token, () => updateDoc(pessoaDoc(token, codigo), { presenca }))

export async function corrigirNome(token: string, pessoa: Pick<Pessoa, 'codigo' | 'nome'>, novo: string): Promise<void> {
  const nome = normalizarNome(novo)
  if (nome === null) throw new Error('Nome inválido.')
  if (nome === pessoa.nome) return
  await salvar(token, () => updateDoc(pessoaDoc(token, pessoa.codigo), { nome, nomeAnterior: pessoa.nome }))
}

export async function corrigirIdade(token: string, codigo: string, idade: number): Promise<void> {
  if (!idadeValida(idade)) throw new Error('Idade inválida.')
  await salvar(token, () => updateDoc(pessoaDoc(token, codigo), { idade }))
}

export interface NovaPessoaDados {
  nome: string
  tipo: Tipo
  idade?: number // só criança, de 0 a 17
}

/** Repetir com o mesmo código não cria duplicata (a regra aceita regravar sem mudança). */
export async function pedirPessoa(token: string, dados: NovaPessoaDados, codigo = novoCodigoPessoa()): Promise<string> {
  const limpo = normalizarNome(dados.nome)
  if (limpo === null) throw new Error('Nome inválido.')
  if (dados.tipo === 'crianca' && !idadeValida(dados.idade)) throw new Error('Idade inválida.')
  await salvar(token, () =>
    setDoc(pessoaDoc(token, codigo), {
      nome: limpo, tipo: dados.tipo, presenca: 'confirmado', situacao: 'pendente', removida: false, origem: 'portal',
      eventoId: eventoDoToken(token),
      ...(dados.tipo === 'crianca' ? { idade: dados.idade } : {}),
    }),
  )
  return codigo
}

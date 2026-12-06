import {
  collectionGroup, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, where, writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'
import { ID_EVENTO } from '../domain/token'

export type TipoEvento = 'casamento' | 'aniversario' | 'outro'
export const TIPOS_EVENTO: { valor: TipoEvento; rotulo: string }[] = [
  { valor: 'casamento', rotulo: 'Casamento' },
  { valor: 'aniversario', rotulo: 'Aniversário' },
  { valor: 'outro', rotulo: 'Outro evento' },
]

export interface EventoResumo {
  id: string
  titulo: string
  tipo: TipoEvento
  papel: 'noivo' | 'portaria'
}

export interface DadosEventoNovo {
  id: string
  titulo: string
  tipo: TipoEvento
  inicio?: Date
  fim?: Date
  descricao?: string
}

/** Eventos em que o e-mail tem algum acesso (administrar ou portaria). */
export async function listarMeusEventos(email: string): Promise<EventoResumo[]> {
  const acessos = await getDocs(query(collectionGroup(db, 'acessos'), where('email', '==', email)))
  const itens = await Promise.all(
    acessos.docs.map(async (a) => {
      const id = a.ref.parent.parent!.id
      const d = (await getDoc(doc(db, `eventos/${id}`))).data() ?? {}
      return {
        id,
        titulo: typeof d.titulo === 'string' ? d.titulo : id,
        tipo: (d.tipo as TipoEvento) ?? 'outro',
        papel: (a.data().papel as 'noivo' | 'portaria') ?? 'portaria',
      }
    }),
  )
  return itens.sort((x, y) => x.titulo.localeCompare(y.titulo, 'pt-BR'))
}

export async function evento(id: string): Promise<Record<string, unknown> | null> {
  const s = await getDoc(doc(db, `eventos/${id}`))
  return s.exists() ? (s.data() as Record<string, unknown>) : null
}

/** Cria um evento e dá acesso de noivo para quem criou, tudo num lote (as regras exigem os dois juntos). */
export async function criarEvento(email: string, d: DadosEventoNovo): Promise<void> {
  if (!ID_EVENTO.test(d.id)) throw new Error('Use só letras minúsculas, números e hífen, de 3 a 40 caracteres.')
  if (!d.titulo.trim()) throw new Error('Informe o nome do evento.')
  if (await evento(d.id)) throw new Error('Já existe um evento com esse identificador.')
  const batch = writeBatch(db)
  batch.set(doc(db, `eventos/${d.id}/acessos/${email}`), { papel: 'noivo', email })
  batch.set(doc(db, `eventos/${d.id}`), {
    titulo: d.titulo.trim(),
    tipo: d.tipo,
    ...(d.descricao?.trim() ? { descricao: d.descricao.trim() } : {}),
    ...(d.inicio ? { inicio: Timestamp.fromDate(d.inicio) } : {}),
    ...(d.fim ? { fim: Timestamp.fromDate(d.fim) } : {}),
    criadoEm: serverTimestamp(),
  })
  await batch.commit()
}

/** Título, tipo e datas do evento. Não mexe em mensagem, locais, Pix nem convidados. */
export async function salvarCabecalhoEvento(id: string, d: Omit<DadosEventoNovo, 'id'>): Promise<void> {
  if (!d.titulo.trim()) throw new Error('Informe o nome do evento.')
  if (d.inicio && d.fim && d.fim.getTime() < d.inicio.getTime()) throw new Error('O fim do evento deve ser depois do início.')
  await setDoc(doc(db, `eventos/${id}`), {
    titulo: d.titulo.trim(),
    tipo: d.tipo,
    descricao: d.descricao?.trim() ? d.descricao.trim() : null,
    inicio: d.inicio ? Timestamp.fromDate(d.inicio) : null,
    fim: d.fim ? Timestamp.fromDate(d.fim) : null,
  }, { merge: true })
}

import { deleteField, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'
import { eventoAtual } from './escopo'

/** Documento do evento atual: a configuração (mensagem, locais, Pix, prazo) fica nele. */
const docEvento = () => doc(db, `eventos/${eventoAtual()}`)

export interface CamposEvento {
  mensagem: string
  fotoDataUrl: string | null // null apaga
  dataLimite: Date | null // null apaga
  igrejaNome: string
  igrejaEndereco: string
  festaLocal: string
  festaEndereco: string
  horaCivil: string // HH:MM, vazio apaga
}

export interface CamposPix {
  pixChave: string // vazio apaga
  pixNome: string
}

const vazio = (v: string) => (v.trim() ? v.trim() : deleteField())

export async function lerEvento(): Promise<Partial<CamposEvento> & { igrejaData?: string }> {
  const s = await getDoc(docEvento())
  if (!s.exists()) return {}
  const d = s.data()
  return {
    mensagem: d.mensagem ?? '',
    fotoDataUrl: d.fotoDataUrl ?? null,
    dataLimite: d.dataLimite ? (d.dataLimite as Timestamp).toDate() : null,
    igrejaData: d.igrejaData,
    igrejaNome: d.igrejaNome ?? '',
    igrejaEndereco: d.igrejaEndereco ?? '',
    festaLocal: d.festaLocal ?? '',
    festaEndereco: d.festaEndereco ?? '',
    horaCivil: d.horaCivil ?? '',
  }
}

/** Grava mensagem, foto, prazo e locais. Datas e roteiro só mudam pela planilha (aba Portal); o Pix, em Presentes. */
export async function salvarEvento(c: CamposEvento): Promise<void> {
  await setDoc(
    docEvento(),
    {
      mensagem: c.mensagem,
      fotoDataUrl: c.fotoDataUrl ?? deleteField(),
      dataLimite: c.dataLimite ? Timestamp.fromDate(c.dataLimite) : null,
      igrejaNome: vazio(c.igrejaNome),
      igrejaEndereco: vazio(c.igrejaEndereco),
      festaLocal: vazio(c.festaLocal),
      festaEndereco: vazio(c.festaEndereco),
      horaCivil: vazio(c.horaCivil),
    },
    { merge: true },
  )
}

export async function lerPix(): Promise<CamposPix> {
  const s = await getDoc(docEvento())
  const d = s.exists() ? s.data() : {}
  return { pixChave: d.pixChave ?? '', pixNome: d.pixNome ?? '' }
}

/** Pix mostrado na lista de presentes. Chave vazia apaga a chave e o nome. */
export async function salvarPix(c: CamposPix): Promise<void> {
  const semChave = !c.pixChave.trim()
  await setDoc(
    docEvento(),
    { pixChave: vazio(c.pixChave), pixNome: semChave ? deleteField() : vazio(c.pixNome) },
    { merge: true },
  )
}

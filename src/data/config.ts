import { deleteField, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

export interface CamposEvento {
  mensagem: string
  fotoDataUrl: string | null // null apaga
  pixChave: string
  pixNome: string
  dataLimite: Date | null // null apaga
  igrejaNome: string
  igrejaEndereco: string
  festaLocal: string
  festaEndereco: string
  horaCivil: string // HH:MM, vazio apaga
}

export async function lerEvento(): Promise<Partial<CamposEvento> & { igrejaData?: string }> {
  const s = await getDoc(doc(db, 'config/publico'))
  if (!s.exists()) return {}
  const d = s.data()
  return {
    mensagem: d.mensagem ?? '',
    fotoDataUrl: d.fotoDataUrl ?? null,
    pixChave: d.pixChave ?? '',
    pixNome: d.pixNome ?? '',
    dataLimite: d.dataLimite ? (d.dataLimite as Timestamp).toDate() : null,
    igrejaData: d.igrejaData,
    igrejaNome: d.igrejaNome ?? '',
    igrejaEndereco: d.igrejaEndereco ?? '',
    festaLocal: d.festaLocal ?? '',
    festaEndereco: d.festaEndereco ?? '',
    horaCivil: d.horaCivil ?? '',
  }
}

/** Grava mensagem, foto, Pix, prazo e locais. Datas e roteiro só mudam pela planilha (aba Portal). */
export async function salvarEvento(c: CamposEvento): Promise<void> {
  const vazio = (v: string) => (v.trim() ? v.trim() : deleteField())
  await setDoc(
    doc(db, 'config/publico'),
    {
      mensagem: c.mensagem,
      fotoDataUrl: c.fotoDataUrl ?? deleteField(),
      pixChave: vazio(c.pixChave),
      pixNome: vazio(c.pixNome),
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

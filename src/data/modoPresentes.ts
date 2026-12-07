import { deleteField, doc, getDoc, setDoc } from 'firebase/firestore'
import { modoDe, type ModoPresentes } from '../domain/presentes'
import { db } from './firebase'
import { eventoAtual } from './escopo'

/** Configuração de presentes do evento atual: modo ('reserva' ou 'sugestoes') e numeração da aniversariante. */
export interface CamposPresentesEvento {
  modo: ModoPresentes
  numeracaoRoupa: string
  numeracaoCalcado: string
  numeracaoBrinquedos: string
}

const docEvento = () => doc(db, `eventos/${eventoAtual()}`)
const vazio = (v: string) => (v.trim() ? v.trim() : deleteField())

export async function lerPresentesEvento(): Promise<CamposPresentesEvento> {
  const s = await getDoc(docEvento())
  const d = s.exists() ? s.data() : {}
  return {
    modo: modoDe(d.modoPresentes),
    numeracaoRoupa: d.numeracaoRoupa ?? '',
    numeracaoCalcado: d.numeracaoCalcado ?? '',
    numeracaoBrinquedos: d.numeracaoBrinquedos ?? '',
  }
}

/** Grava modo e numeração. Campo vazio apaga a numeração correspondente. */
export async function salvarPresentesEvento(c: CamposPresentesEvento): Promise<void> {
  await setDoc(
    docEvento(),
    {
      modoPresentes: c.modo,
      numeracaoRoupa: vazio(c.numeracaoRoupa),
      numeracaoCalcado: vazio(c.numeracaoCalcado),
      numeracaoBrinquedos: vazio(c.numeracaoBrinquedos),
    },
    { merge: true },
  )
}

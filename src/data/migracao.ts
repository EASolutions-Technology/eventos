import { collection, doc, getDoc, getDocs, writeBatch, type DocumentData, type Firestore } from 'firebase/firestore'
import { db } from './firebase'
import { EVENTO_PADRAO } from '../domain/token'

export interface ResumoMigracao {
  familias: number
  pessoas: number
  reservas: number
  presentes: number
  vagas: number
  ingressos: number
  privado: number
  acessos: number
}

type Op = { caminho: string; dados: DocumentData }

/**
 * Copia os dados do casamento (antes dos eventos) para eventos/casamento. Só copia: o original fica
 * intacto até você conferir e remover depois.
 * Pode ser repetida: vagas e reservas já copiadas são mantidas (as regras não deixam regravá-las) e o
 * resto é gravado com merge. Quem migra vira administrador do casamento (e os outros autorizados viram acessos).
 */
export async function migrarCasamentoEm(conexao: Firestore, email: string): Promise<ResumoMigracao> {
  const base = `eventos/${EVENTO_PADRAO}`
  const resumo: ResumoMigracao = { familias: 0, pessoas: 0, reservas: 0, presentes: 0, vagas: 0, ingressos: 0, privado: 0, acessos: 1 }

  // 1º: o acesso de quem migra e o evento. As regras leem o estado ANTES do lote (não enxergam o que o
  // próprio lote cria), então isto é gravado sozinho. Sem este acesso, as demais leituras e gravações são negadas.
  const cfg = await getDoc(doc(conexao, 'config/publico'))
  await gravarLotes(conexao, [
    { caminho: `${base}/acessos/${email}`, dados: { papel: 'noivo', email } },
    { caminho: base, dados: { ...(cfg.data() ?? {}), titulo: 'Casamento Alisson e Thais', tipo: 'casamento' } },
  ])

  const ops: Op[] = []

  // Autorizados viram acessos do casamento (noivos e portaria).
  for (const a of (await getDocs(collection(conexao, 'autorizados'))).docs) {
    const papel = a.data().papel
    if ((papel === 'noivo' || papel === 'portaria') && a.id !== email) {
      ops.push({ caminho: `${base}/acessos/${a.id}`, dados: { papel, email: a.id } })
      resumo.acessos++
    }
  }

  const familias = await getDocs(collection(conexao, 'familias'))
  for (const f of familias.docs) {
    const token = f.id
    ops.push({ caminho: `${base}/familias/${token}`, dados: f.data() })
    resumo.familias++
    for (const p of (await getDocs(collection(conexao, `familias/${token}/pessoas`))).docs) {
      ops.push({ caminho: `${base}/familias/${token}/pessoas/${p.id}`, dados: { ...p.data(), eventoId: EVENTO_PADRAO } })
      resumo.pessoas++
    }
    // reserva já copiada: a regra só deixa o noivo mudar `pago`; por isso não regrava
    const jaReservas = await idsExistentes(conexao, `${base}/familias/${token}/reservas`)
    for (const r of (await getDocs(collection(conexao, `familias/${token}/reservas`))).docs) {
      resumo.reservas++
      if (jaReservas.has(r.id)) continue
      ops.push({ caminho: `${base}/familias/${token}/reservas/${r.id}`, dados: { ...r.data(), eventoId: EVENTO_PADRAO } })
    }
  }

  for (const p of (await getDocs(collection(conexao, 'privado'))).docs) {
    ops.push({ caminho: `${base}/privado/${p.id}`, dados: p.data() })
    resumo.privado++
  }
  for (const i of (await getDocs(collection(conexao, 'ingressos'))).docs) {
    ops.push({ caminho: `${base}/ingressos/${i.id}`, dados: i.data() })
    resumo.ingressos++
  }
  for (const pr of (await getDocs(collection(conexao, 'presentes'))).docs) {
    ops.push({ caminho: `${base}/presentes/${pr.id}`, dados: pr.data() })
    resumo.presentes++
    // vaga é imutável nas regras: se já existe, não regrava
    const jaVagas = await idsExistentes(conexao, `${base}/presentes/${pr.id}/vagas`)
    for (const v of (await getDocs(collection(conexao, `presentes/${pr.id}/vagas`))).docs) {
      resumo.vagas++
      if (jaVagas.has(v.id)) continue
      ops.push({ caminho: `${base}/presentes/${pr.id}/vagas/${v.id}`, dados: { ...v.data(), eventoId: EVENTO_PADRAO } })
    }
  }

  await gravarLotes(conexao, ops)
  return resumo
}

async function idsExistentes(conexao: Firestore, caminho: string): Promise<Set<string>> {
  return new Set((await getDocs(collection(conexao, caminho))).docs.map((d) => d.id))
}

/** Lotes de até 400 gravações. Cada lote enxerga só o estado gravado pelos lotes anteriores. */
async function gravarLotes(conexao: Firestore, ops: Op[]): Promise<void> {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(conexao)
    for (const op of ops.slice(i, i + 400)) batch.set(doc(conexao, op.caminho), op.dados, { merge: true })
    await batch.commit()
  }
}

/** Migração do casamento no navegador do noivo logado. */
export const migrarCasamento = (email: string) => migrarCasamentoEm(db, email)

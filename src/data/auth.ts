import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { auth, db } from './firebase'

export type Papel = 'noivo' | 'portaria'
export type Sessao =
  | { estado: 'carregando' }
  | { estado: 'deslogado' }
  | { estado: 'logado'; email: string; papel: Papel | null; erro?: string }

/** Quem está logado e qual o papel dele (lido em autorizados/{email em minúsculas}). */
export function usarSessao(): Sessao {
  const [sessao, setSessao] = useState<Sessao>({ estado: 'carregando' })
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) return setSessao({ estado: 'deslogado' })
        const email = (user.email ?? '').toLowerCase()
        const viaGoogle = user.emailVerified && user.providerData.some((p) => p.providerId === 'google.com')
        if (!viaGoogle || !email) return setSessao({ estado: 'logado', email, papel: null })
        try {
          const snap = await getDoc(doc(db, 'autorizados', email))
          const papel = snap.exists() ? snap.data().papel : null
          setSessao({ estado: 'logado', email, papel: papel === 'noivo' || papel === 'portaria' ? papel : null })
        } catch {
          setSessao({ estado: 'logado', email, papel: null, erro: 'Não foi possível verificar o acesso.' })
        }
      }),
    [],
  )
  return sessao
}

export function usarPapel(): 'carregando' | Papel | null {
  const s = usarSessao()
  if (s.estado === 'carregando') return 'carregando'
  return s.estado === 'logado' ? s.papel : null
}

export async function entrarComGoogle(): Promise<string | null> {
  const provedor = new GoogleAuthProvider()
  provedor.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provedor)
    return null
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return null
    if (codigo === 'auth/popup-blocked') return 'Permita pop-ups neste site e tente de novo.'
    return 'Não foi possível entrar. Tente de novo.'
  }
}

export const sair = () => signOut(auth)

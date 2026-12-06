import { getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { abertoComoApp, ehIOS } from '../instalacao'
import { auth, db } from './firebase'

export type Papel = 'noivo' | 'portaria'
export type Sessao =
  | { estado: 'carregando' }
  | { estado: 'deslogado'; erro?: string }
  | { estado: 'logado'; email: string; papel: Papel | null; erro?: string }

const MSG_FALHA = 'Não foi possível entrar. Tente de novo.'

/** Quem está logado e qual o papel dele (lido em autorizados/{email em minúsculas}). */
export function usarSessao(): Sessao {
  const [sessao, setSessao] = useState<Sessao>({ estado: 'carregando' })
  useEffect(() => {
    let ativo = true
    // Volta do login por redirecionamento (app instalado no iPhone): o usuário chega pelo onAuthStateChanged;
    // aqui só aparece o erro, se houver.
    getRedirectResult(auth).catch(() => {
      if (ativo) setSessao((s) => (s.estado === 'logado' ? s : { estado: 'deslogado', erro: MSG_FALHA }))
    })
    const parar = onAuthStateChanged(auth, async (user) => {
      if (!user) return setSessao((s) => (s.estado === 'deslogado' ? s : { estado: 'deslogado' }))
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
    })
    return () => {
      ativo = false
      parar()
    }
  }, [])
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
    // O app instalado no iPhone não devolve o resultado do popup para a janela do app.
    if (abertoComoApp() && ehIOS()) {
      await signInWithRedirect(auth, provedor)
      return null
    }
    await signInWithPopup(auth, provedor)
    return null
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return null
    if (codigo === 'auth/popup-blocked') return 'Permita pop-ups neste site e tente de novo.'
    return MSG_FALHA
  }
}

export const sair = () => signOut(auth)
